# detect_parts.ps1 - read everything Windows can tell about this PC, for the 3D showcase.
#
# Agents run this themselves when their shell is on this PC. From PowerShell:
#   powershell -NoProfile -ExecutionPolicy Bypass -File scripts\detect_parts.ps1
# From Git Bash (Claude Code's shell on Windows):
#   powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/detect_parts.ps1
#
# It needs no admin rights, installs nothing and changes nothing. It writes build\parts.json
# (build\ is in .gitignore) and prints a short summary plus the list of what it could NOT find.
# It skips serial numbers, MAC addresses, the computer name and the user name on purpose, and
# keeps only the VID:PID part of USB device ids (the rest of an id can hold a serial number).
# Written for Windows PowerShell 5.1 (built into Windows 10 and 11); also runs in PowerShell 7.

# If the agent's shell is not on this PC (for example a Linux sandbox), the user runs it once
# by hand with -Clipboard and pastes the result into the chat. See SKILL.md step 1.
param([string]$Out, [switch]$Clipboard)
if (-not $Out) {
  # Inside the repo: <repo>\build\parts.json. Run on its own: parts.json in the current folder.
  if ((Split-Path $PSScriptRoot -Leaf) -eq 'scripts') { $Out = Join-Path (Split-Path $PSScriptRoot -Parent) 'build\parts.json' }
  else { $Out = Join-Path (Get-Location) 'parts.json' }
}

$ErrorActionPreference = 'SilentlyContinue'
function Clean($s) {
  if ($null -eq $s) { return $null }
  $t = "$s".Trim()
  if ($t -match '^(|Default string|To be filled by O\.E\.M\.|System Product Name|System manufacturer|System Version|Not Specified|Not Applicable|None)$') { return $null }
  return $t
}
function Chars($a) { if (-not $a) { return $null }; Clean ((($a | Where-Object { $_ -ne 0 }) | ForEach-Object { [char]$_ }) -join '') }

$r = [ordered]@{ tool = 'pc-showcase-kit detect_parts.ps1 v2'; scanned = (Get-Date).ToString('s') }

# ---- system, board, BIOS. A prebuilt PC's model can name its case; a DIY PC says "Default string"
# or repeats the board maker.
$cs = Get-CimInstance Win32_ComputerSystem
$bb = Get-CimInstance Win32_BaseBoard
$bi = Get-CimInstance Win32_BIOS
$en = Get-CimInstance Win32_SystemEnclosure | Select-Object -First 1
$r.system = [ordered]@{ maker = Clean $cs.Manufacturer; model = Clean $cs.Model; family = Clean $cs.SystemFamily; chassisTypes = @($en.ChassisTypes); chassisMaker = Clean $en.Manufacturer }
$r.maybePrebuilt = [bool]($r.system.maker -and $r.system.model -and ($r.system.maker -notmatch 'ASUS|Micro-Star|MSI|Gigabyte|ASRock|Biostar|NZXT') -and ($r.system.model -notmatch '^MS-\d'))
$r.board = [ordered]@{ maker = Clean $bb.Manufacturer; model = Clean $bb.Product; revision = Clean $bb.Version; bios = Clean $bi.SMBIOSBIOSVersion; biosMaker = Clean $bi.Manufacturer }

# ---- CPU
$r.cpu = @(Get-CimInstance Win32_Processor | ForEach-Object { [ordered]@{ name = Clean $_.Name; cores = $_.NumberOfCores; threads = $_.NumberOfLogicalProcessors; socket = Clean $_.SocketDesignation } })

# ---- RAM. partNumber is the kit's exact model: look it up for stick height and RGB.
$r.ram = @(Get-CimInstance Win32_PhysicalMemory | ForEach-Object {
  [ordered]@{ slot = Clean $_.DeviceLocator; bank = Clean $_.BankLabel; maker = Clean $_.Manufacturer; partNumber = Clean $_.PartNumber
              gb = [math]::Round($_.Capacity / 1GB); speed = $_.Speed; configuredSpeed = $_.ConfiguredClockSpeed; smbiosType = $_.SMBIOSMemoryType } })
$r.ramSlotsOnBoard = (Get-CimInstance Win32_PhysicalMemoryArray | Measure-Object -Property MemoryDevices -Sum).Sum

# ---- GPU. The second half of the PCI SUBSYS id is the card maker's (board partner's) vendor id.
$partners = @{ '1043'='ASUS'; '1462'='MSI'; '1458'='Gigabyte'; '19DA'='Zotac'; '196E'='PNY'; '3842'='EVGA'; '1569'='Palit'; '10B0'='Gainward'
               '1682'='XFX'; '1DA2'='Sapphire'; '174B'='PC Partner (Sapphire, Zotac, Inno3D)'; '1849'='ASRock'; '148C'='PowerColor'; '7377'='Colorful'
               '1B4C'='Galax / KFA2'; '10DE'='NVIDIA (Founders Edition)'; '1002'='AMD (reference card)'; '8086'='Intel'; '1028'='Dell'; '103C'='HP'; '17AA'='Lenovo' }
# Win32_VideoController.AdapterRAM stops at 4 GB, so read the real VRAM size from the driver's registry key.
$vramByDesc = @{}
Get-ChildItem 'HKLM:\SYSTEM\CurrentControlSet\Control\Class\{4d36e968-e325-11ce-bfc1-08002be10318}' | ForEach-Object {
  $p = Get-ItemProperty $_.PSPath
  if ($p.DriverDesc -and $p.'HardwareInformation.qwMemorySize') { $vramByDesc[$p.DriverDesc] = [math]::Round([double]$p.'HardwareInformation.qwMemorySize' / 1GB) } }
$r.gpu = @(Get-CimInstance Win32_VideoController | ForEach-Object {
  $id = "$($_.PNPDeviceID)"; $ven = $null; $dev = $null; $sub = $null
  if ($id -match 'VEN_([0-9A-F]{4})') { $ven = $Matches[1] }
  if ($id -match 'DEV_([0-9A-F]{4})') { $dev = $Matches[1] }
  if ($id -match 'SUBSYS_([0-9A-F]{4})([0-9A-F]{4})') { $sub = $Matches[2] }
  $partner = $null; if ($sub) { $partner = $partners[$sub] }
  [ordered]@{ name = Clean $_.Name; vramGB = $vramByDesc[$_.Name]; driver = Clean $_.DriverVersion; pciVendor = $ven; pciDevice = $dev
              boardPartnerId = $sub; boardPartner = $partner; isVirtual = [bool](-not $ven -or $ven -eq '1414') } })

# ---- drives
$r.drives = @(Get-PhysicalDisk | ForEach-Object { [ordered]@{ name = Clean $_.FriendlyName; type = "$($_.MediaType)"; bus = "$($_.BusType)"; gb = [math]::Round($_.Size / 1GB) } })

# ---- monitors: model name and size from the monitor's own EDID, plus the current resolution
$sizes = @{}
Get-CimInstance -Namespace root\wmi WmiMonitorBasicDisplayParams | ForEach-Object {
  $w = $_.MaxHorizontalImageSize; $h = $_.MaxVerticalImageSize
  if ($w -and $h) { $sizes[$_.InstanceName] = [math]::Round([math]::Sqrt($w * $w + $h * $h) / 2.54) } }
$r.monitors = @(Get-CimInstance -Namespace root\wmi WmiMonitorID | ForEach-Object {
  [ordered]@{ maker = Chars $_.ManufacturerName; name = Chars $_.UserFriendlyName; productCode = Chars $_.ProductCodeID; inchesApprox = $sizes[$_.InstanceName] } })
$r.displays = @(Get-CimInstance Win32_VideoController | Where-Object { $_.CurrentHorizontalResolution } | ForEach-Object { "$($_.CurrentHorizontalResolution)x$($_.CurrentVerticalResolution) @ $($_.CurrentRefreshRate) Hz" })

# ---- USB devices. AIO pumps, fan and RGB hubs and "digital" power supplies (Corsair HXi, RMi and
# AXi, NZXT E series and others) are USB devices inside the case. busName is the name the device
# reports about itself, which is often its exact model (for example "HX1000i" or "Kraken").
$vendors = @{ '1B1C'='Corsair'; '1E71'='NZXT'; '0CF2'='ENE (Lian Li UNI hubs)'; '0B05'='ASUS'; '1462'='MSI'; '048D'='ITE (Gigabyte RGB Fusion)'
              '264A'='Thermaltake'; '2516'='Cooler Master'; '0C70'='Aqua Computer'; '1532'='Razer'; '046D'='Logitech'; '1038'='SteelSeries' }
$caseVendors = 'Corsair|NZXT|ENE|ITE|Thermaltake|Cooler Master|Aqua'
$coolingWords = 'PSU|Power Supply|HX\d+i|RM\d+[ei]|AX\d+i|Kraken|AIO|Cooler|Pump|iCUE|Commander|Lighting Node|LINK|UNI ?HUB|Smart Device|RGB|LED|Fan|Controller|LCD|Aura|Mystic|Polychrome|Fusion|Riing|Galahad|Hydroshift|Capellix|Elite'
$psuWords = 'PSU|Power Supply|HX\d{3,4}i|RM\d{3,4}i|AX\d{3,4}i|HXi|RMi|AXi|NZXT E\d{3}|Toughpower|Dark Power'
$seen = @{}
$r.usb = @(Get-CimInstance Win32_PnPEntity | Where-Object { "$($_.PNPDeviceID)" -match '^USB\\VID_[0-9A-F]{4}&PID_[0-9A-F]{4}' } | ForEach-Object {
  $id = "$($_.PNPDeviceID)"
  $vid = $id.Substring(8, 4); $pid4 = $id.Substring(17, 4); $key = "$vid`:$pid4"
  if (-not $seen.ContainsKey($key) -and "$($_.Name)" -notmatch 'Root Hub|Generic USB Hub|Generic SuperSpeed USB Hub|Host Controller') {
    $seen[$key] = 1
    $bus = (Get-PnpDeviceProperty -InstanceId $id -KeyName 'DEVPKEY_Device_BusReportedDeviceDesc').Data
    $vendor = $vendors[$vid]
    $text = "$($_.Name) $bus $($_.Manufacturer) $vendor"
    [ordered]@{ vidpid = $key; vendor = $vendor; name = Clean $_.Name; busName = Clean $bus; maker = Clean $_.Manufacturer
                likelyCoolingOrRgb = [bool](($vendor -and $vendor -match $caseVendors) -or $text -match $coolingWords)
                looksLikePsu = [bool]($text -match $psuWords) } } })

# ---- fan and RGB software, and where its settings live on disk
$r.software = @(Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' |
  Where-Object { $_.DisplayName -match 'iCUE|Corsair|NZXT|CAM|L-Connect|Lian|SignalRGB|OpenRGB|Thermaltake|TT RGB|Cooler Master|MasterPlus|Deepcool|Arctic|be quiet|Fractal|Phanteks|HYTE|Nexus|Armoury|Aura|Mystic|MSI Center|RGB Fusion|Gigabyte Control|Polychrome|FanControl|CPUID|CPU-Z|HWiNFO|HWMonitor' } |
  Sort-Object DisplayName -Unique | ForEach-Object { [ordered]@{ name = $_.DisplayName; version = $_.DisplayVersion } })

$cfgDirs = "$env:APPDATA\Corsair\CUE5", "$env:APPDATA\Corsair\CUE4", "$env:APPDATA\L-Connect-3", "$env:LOCALAPPDATA\L-Connect-3", "$env:LOCALAPPDATA\Lian-Li",
           "$env:ProgramData\Lian-Li", "$env:APPDATA\NZXT CAM", "$env:LOCALAPPDATA\VortxEngine", "$env:APPDATA\WhirlwindFX", "$env:APPDATA\OpenRGB",
           "${env:ProgramFiles(x86)}\FanControl\Configurations", "$env:ProgramFiles\FanControl\Configurations", "$env:LOCALAPPDATA\FanControl"
$r.settingsFiles = @(foreach ($d in $cfgDirs) {
  if ($d -and (Test-Path $d)) {
    Get-ChildItem $d -Recurse -File | Where-Object { $_.Length -lt 2MB -and $_.Extension -match '^\.(json|ini|cfg|xml|orp|cueprofile)$' -and $_.Name -notmatch 'log|crash' } |
      Sort-Object LastWriteTime -Descending | Select-Object -First 25 | ForEach-Object { [ordered]@{ path = $_.FullName; kb = [math]::Ceiling($_.Length / 1KB); changed = $_.LastWriteTime.ToString('yyyy-MM-dd') } } } })

# FanControl names every fan header, and people often name them by position ("Top 1", "Rad").
$fc = "${env:ProgramFiles(x86)}\FanControl\Configurations\userConfig.json", "$env:ProgramFiles\FanControl\Configurations\userConfig.json" | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if ($fc) {
  $m = (Get-Content $fc -Raw | ConvertFrom-Json).Main
  $r.fanControl = [ordered]@{ fans = @($m.FanSensors | ForEach-Object { $_.Name }); controls = @($m.Controls | ForEach-Object { $_.Name }) } }

# ---- helper tools already on this PC (SKILL.md step 1 says when the agent may run them)
$tools = [ordered]@{}
foreach ($p in "$env:ProgramFiles\CPUID\CPU-Z\cpuz.exe", "${env:ProgramFiles(x86)}\CPUID\CPU-Z\cpuz.exe") { if ($p -and (Test-Path $p)) { $tools.cpuz = $p; break } }
foreach ($p in "$env:ProgramFiles\OpenRGB\OpenRGB.exe", "${env:ProgramFiles(x86)}\OpenRGB\OpenRGB.exe", "$env:LOCALAPPDATA\Programs\OpenRGB\OpenRGB.exe") { if ($p -and (Test-Path $p)) { $tools.openrgb = $p; break } }
$r.tools = $tools

# ---- what is still missing, so the agent knows what to ask (one question at a time)
$usbAll = @($r.usb)
$missing = New-Object System.Collections.ArrayList
if (-not $r.maybePrebuilt) { [void]$missing.Add('case: maker, model, colour, reversed or standard layout') }
if (-not ($usbAll | Where-Object { $_.looksLikePsu })) { [void]$missing.Add('power supply: maker, model, wattage') }
if (-not ($usbAll | Where-Object { "$($_.name) $($_.busName)" -match 'Kraken|AIO|Cooler|Pump|Capellix|Elite|Galahad|Hydroshift|H\d{3}i' })) { [void]$missing.Add('CPU cooler: AIO or air, model, radiator size and where it is mounted') }
if (-not $r.fanControl) { [void]$missing.Add('fans: model, how many, and where (top, side, bottom, rear)') }
if (@($r.settingsFiles).Count -eq 0) { [void]$missing.Add('RGB colours and effect (no lighting app settings found)') } else { [void]$missing.Add('RGB colours and effect: read the settings files first') }
if (@($r.ram | Where-Object { -not $_.partNumber }).Count -gt 0) { [void]$missing.Add('RAM kit model: part number is blank in Windows (CPU-Z SPD tab has it)') }
if (@($r.gpu | Where-Object { -not $_.isVirtual -and -not $_.boardPartner }).Count -gt 0) { [void]$missing.Add('GPU maker: the board partner id is not in the script list, look it up') }
$r.stillNeeded = @($missing)

# ---- write the JSON and print a short summary
$dir = Split-Path $Out -Parent
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
$json = $r | ConvertTo-Json -Depth 6
$json | Set-Content -Path $Out -Encoding UTF8
if ($Clipboard) { $json | Set-Clipboard; "Copied the parts list to the clipboard. Paste it into the chat with your agent." }

"Wrote $Out"
"Board:    $($r.board.maker) $($r.board.model)"
"CPU:      $(($r.cpu | ForEach-Object { $_.name }) -join ', ')"
"RAM:      $(($r.ram | ForEach-Object { "$($_.gb) GB $($_.maker) $($_.partNumber)" }) -join ' | ')"
"GPU:      $(($r.gpu | Where-Object { -not $_.isVirtual } | ForEach-Object { "$($_.name) ($($_.boardPartner), $($_.vramGB) GB)" }) -join ' | ')"
"Drives:   $(($r.drives | ForEach-Object { "$($_.name) $($_.gb) GB" }) -join ' | ')"
"Monitors: $(($r.monitors | ForEach-Object { "$($_.maker) $($_.name) ~$($_.inchesApprox) in" }) -join ' | ')"
"Cooling and RGB over USB: $(($usbAll | Where-Object { $_.likelyCoolingOrRgb } | ForEach-Object { if ($_.busName) { $_.busName } else { $_.name } }) -join ' | ')"
"Software: $(($r.software | ForEach-Object { $_.name }) -join ', ')"
"Settings files: $(@($r.settingsFiles).Count)   Tools found: $(@($r.tools.Keys) -join ', ')"
""
"Still needed:"
$r.stillNeeded | ForEach-Object { "  - $_" }

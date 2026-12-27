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

# If the agent's shell is a sandbox (Cowork), it opens this PC's PowerShell with computer use and
# runs the script there; build\parts.json lands in the shared repo folder. See SKILL.md step 1.
param([string]$Out)
if (-not $Out) {
  # Inside the repo: <repo>\build\parts.json. Run on its own: parts.json in the current folder.
  if ((Split-Path $PSScriptRoot -Leaf) -eq 'scripts') { $Out = Join-Path (Split-Path $PSScriptRoot -Parent) 'build\parts.json' }
  else { $Out = Join-Path (Get-Location) 'parts.json' }
}

$ErrorActionPreference = 'SilentlyContinue'
function Clean($s) {
  if ($null -eq $s) { return $null }
  $t = "$s".Trim()
  if ($t -match '^(|Default string|To be filled by O\.E\.M\.|System Product Name|System manufacturer|System Version|Not Specified|Not Applicable|None|Unknown|Undefined)$') { return $null }
  return $t
}
function Chars($a) { if (-not $a) { return $null }; Clean ((($a | Where-Object { $_ -ne 0 }) | ForEach-Object { [char]$_ }) -join '') }
# Long hex runs in registry key names can be serial numbers: mask them.
function Mask($s) { if ($null -eq $s) { return $null }; "$s" -replace '[0-9A-Fa-f]{12,}', '...' }

$r = [ordered]@{ tool = 'pc-showcase-kit detect_parts.ps1 v3'; scanned = (Get-Date).ToString('s') }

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

# ---- RAM. partNumber is the stick's model: look it up for stick height and RGB. It is the
# module's number, not the kit's: G.Skill's F5-6000J3038F16G is the same for Trident Z5 RGB,
# Trident Z5 Neo and Flare X5, so the series and RGB can stay unknown (see stillNeeded).
# Windows often says "Unknown" or a JEDEC id for the maker; fall back to the id, then the part number.
$jedec = @{ '04CD'='G.Skill'; 'CD04'='G.Skill'; '029E'='Corsair'; '9E02'='Corsair'; '0198'='Kingston'; '9801'='Kingston'; '859B'='Crucial'; '9B85'='Crucial'
            '80CE'='Samsung'; 'CE80'='Samsung'; '00CE'='Samsung'; '80AD'='SK hynix'; 'AD80'='SK hynix'; '802C'='Micron'; '2C80'='Micron' }
$ramPrefixes = [ordered]@{ '^F[345]-'='G.Skill'; '^CM[A-Z]'='Corsair'; '^(KF|KHX|KVR)'='Kingston'; '^(CT|BL)\d'='Crucial'; '^(TF|TD|FF|TED|TLZ|TC)'='TeamGroup'
                           '^(AX[45]U|AD[45]U)'='ADATA'; '^PV|^PSD'='Patriot'; '^M[34]\d{2}[A-Z]'='Samsung'; '^HMA|^HMC|^HMCG'='SK hynix'; '^MT[A-Z0-9]'='Micron' }
$r.ram = @(Get-CimInstance Win32_PhysicalMemory | ForEach-Object {
  $pn = Clean $_.PartNumber; $mk = Clean $_.Manufacturer; $from = 'windows'
  if ($mk -and $mk -match '^(0x)?([0-9A-F]{4})$') { $mk = $jedec[$Matches[2]]; $from = 'JEDEC id' }
  if (-not $mk -and $pn) { foreach ($k in $ramPrefixes.Keys) { if ($pn -match $k) { $mk = $ramPrefixes[$k]; $from = 'part number'; break } } }
  if (-not $mk) { $from = $null }
  [ordered]@{ slot = Clean $_.DeviceLocator; bank = Clean $_.BankLabel; maker = $mk; makerFrom = $from; partNumber = $pn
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
  $subDev = $null; if ($id -match 'SUBSYS_([0-9A-F]{4})([0-9A-F]{4})') { $subDev = $Matches[1]; $sub = $Matches[2] }
  $name = Clean $_.Name
  # Graphics built into the CPU (AMD Ryzen "Radeon(TM) Graphics", Intel UHD/Iris) carries the
  # motherboard maker's id, so it would read as "an MSI card with 0 GB". It is not a card.
  $integrated = [bool](($ven -eq '1002' -and $name -match '^AMD Radeon\(TM\)( \d+M)? Graphics$|Radeon\(TM\) Vega|Vega \d+ Graphics|Radeon \d{3}M') -or
                       ($ven -eq '8086' -and $name -match 'UHD|Iris|HD Graphics|Intel\(R\) Graphics') -or ($vramByDesc[$_.Name] -eq 0 -and $ven -in '1002', '8086'))
  $partner = $null; if ($sub -and -not $integrated) { $partner = $partners[$sub] }
  [ordered]@{ name = $name; vramGB = $vramByDesc[$_.Name]; driver = Clean $_.DriverVersion; pciVendor = $ven; pciDevice = $dev
              boardPartnerId = $sub; boardPartnerModelId = $subDev; boardPartner = $partner; integrated = $integrated
              isVirtual = [bool](-not $ven -or $ven -eq '1414') } })
$cards = @($r.gpu | Where-Object { -not $_.isVirtual -and -not $_.integrated })

# ---- drives
$r.drives = @(Get-PhysicalDisk | ForEach-Object { [ordered]@{ name = Clean $_.FriendlyName; type = "$($_.MediaType)"; bus = "$($_.BusType)"; gb = [math]::Round($_.Size / 1GB) } })

# ---- monitors: model name and size from the monitor's own EDID, plus the current resolution
$sizes = @{}
Get-CimInstance -Namespace root\wmi WmiMonitorBasicDisplayParams | ForEach-Object {
  $w = $_.MaxHorizontalImageSize; $h = $_.MaxVerticalImageSize
  if ($w -and $h) { $sizes[$_.InstanceName] = [math]::Round([math]::Sqrt($w * $w + $h * $h) / 2.54) } }
$monMakers = @{ 'SAM'='Samsung'; 'LEN'='Lenovo'; 'DEL'='Dell'; 'GSM'='LG'; 'AUS'='ASUS'; 'ACI'='ASUS'; 'ACR'='Acer'; 'AOC'='AOC'; 'BNQ'='BenQ'; 'HWP'='HP'; 'HPN'='HP'
                 'MSI'='MSI'; 'GBT'='Gigabyte'; 'PHL'='Philips'; 'VSC'='ViewSonic'; 'SNY'='Sony'; 'AOR'='Alienware'; 'XMI'='Xiaomi'; 'KTC'='KTC'; 'GIG'='Gigabyte' }
$r.monitors = @(Get-CimInstance -Namespace root\wmi WmiMonitorID | ForEach-Object {
  $code = $null; if ("$($_.InstanceName)" -match '^DISPLAY\\([A-Z]{3}[0-9A-F]{4})\\') { $code = $Matches[1] }
  $mk = Chars $_.ManufacturerName
  [ordered]@{ maker = $mk; makerName = $monMakers[$mk]; name = Chars $_.UserFriendlyName; productCode = Chars $_.ProductCodeID; pnpCode = $code; inchesApprox = $sizes[$_.InstanceName] } })

# Resolution and refresh rate per monitor. Win32_VideoController only gives one line per graphics
# adapter, so a USB dock running two 60 Hz monitors looked like a second 240 Hz screen. Ask Windows
# for each desktop screen instead (user32, no admin), and match it to the monitor by its PnP code.
try {
  if (-not ('PcsDisp' -as [type])) {
    Add-Type -ErrorAction Stop -TypeDefinition @"
using System; using System.Runtime.InteropServices;
public static class PcsDisp {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct DISPLAY_DEVICE { public int cb;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string DeviceName;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceString;
    public int StateFlags;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceID;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string DeviceKey; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct DEVMODE {
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmDeviceName;
    public short dmSpecVersion; public short dmDriverVersion; public short dmSize; public short dmDriverExtra; public int dmFields;
    public int dmPositionX; public int dmPositionY; public int dmDisplayOrientation; public int dmDisplayFixedOutput;
    public short dmColor; public short dmDuplex; public short dmYResolution; public short dmTTOption; public short dmCollate;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string dmFormName;
    public short dmLogPixels; public int dmBitsPerPel; public int dmPelsWidth; public int dmPelsHeight; public int dmDisplayFlags; public int dmDisplayFrequency;
    public int dmICMMethod; public int dmICMIntent; public int dmMediaType; public int dmDitherType; public int dmReserved1; public int dmReserved2;
    public int dmPanningWidth; public int dmPanningHeight; }
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplayDevices(string lpDevice, uint iDevNum, ref DISPLAY_DEVICE lpDisplayDevice, uint dwFlags);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern bool EnumDisplaySettings(string deviceName, int modeNum, ref DEVMODE devMode);
}
"@
  }
  $list = New-Object System.Collections.ArrayList
  for ($i = 0; $i -lt 16; $i++) {
    $dd = New-Object PcsDisp+DISPLAY_DEVICE; $dd.cb = [Runtime.InteropServices.Marshal]::SizeOf($dd)
    if (-not [PcsDisp]::EnumDisplayDevices([NullString]::Value, [uint32]$i, [ref]$dd, 0)) { break }
    if (($dd.StateFlags -band 1) -eq 0) { continue }   # 1 = attached to the desktop
    $dm = New-Object PcsDisp+DEVMODE; $dm.dmSize = [int16][Runtime.InteropServices.Marshal]::SizeOf($dm)
    if (-not [PcsDisp]::EnumDisplaySettings($dd.DeviceName, -1, [ref]$dm)) { continue }   # -1 = current mode
    $mon = New-Object PcsDisp+DISPLAY_DEVICE; $mon.cb = [Runtime.InteropServices.Marshal]::SizeOf($mon)
    $code = $null
    if ([PcsDisp]::EnumDisplayDevices($dd.DeviceName, 0, [ref]$mon, 0) -and $mon.DeviceID -match '^MONITOR\\([A-Z]{3}[0-9A-F]{4})\\') { $code = $Matches[1] }
    $m = $null; if ($code) { $m = $r.monitors | Where-Object { $_.pnpCode -eq $code } | Select-Object -First 1 }
    [void]$list.Add([ordered]@{ monitor = $(if ($m) { $m.name } else { $null }); pnpCode = $code; adapter = Clean $dd.DeviceString
                                resolution = "$($dm.dmPelsWidth)x$($dm.dmPelsHeight)"; hz = $dm.dmDisplayFrequency; primary = [bool]($dd.StateFlags -band 4) })
  }
  $r.displays = @($list)
} catch {
  $r.displays = @(Get-CimInstance Win32_VideoController | Where-Object { $_.CurrentHorizontalResolution } | ForEach-Object {
    [ordered]@{ monitor = $null; adapter = Clean $_.Name; resolution = "$($_.CurrentHorizontalResolution)x$($_.CurrentVerticalResolution)"; hz = $_.CurrentRefreshRate; note = 'per graphics adapter, not per monitor' } })
}

# ---- USB devices. AIO pumps, fan and RGB hubs and "digital" power supplies (Corsair HXi, RMi and
# AXi, NZXT E series and others) are USB devices inside the case. busName is the name the device
# reports about itself, which is often its exact model (for example "HX1000i" or "Kraken").
$vendors = @{ '1B1C'='Corsair'; '1E71'='NZXT'; '0CF2'='ENE (Lian Li UNI hubs)'; '0B05'='ASUS'; '1462'='MSI'; '0DB0'='MSI'; '048D'='ITE (Gigabyte RGB Fusion)'
              '264A'='Thermaltake'; '2516'='Cooler Master'; '0C70'='Aqua Computer'; '1532'='Razer'; '046D'='Logitech'; '1038'='SteelSeries' }
$caseVendors = 'Corsair|NZXT|ENE|ITE|Thermaltake|Cooler Master|Aqua'
# Specific words only. Plain "LINK" matched DisplayLink docks, and "Controller" matched the
# "(Standard USB Host Controller)" maker name Windows gives to many ordinary USB devices.
$coolingWords = 'PSU|Power Supply|HX\d+i|RM\d+[ei]|AX\d+i|Kraken|AIO|Liquid Cooler|CPU Cooler|Pump|iCUE|Commander|Lighting Node|iCUE LINK|UNI ?HUB|Lian ?Li|Smart Device|RGB|ARGB|LED Controller|Fan Controller|Fan Hub|Aura|Mystic|Polychrome|RGB Fusion|Riing|Galahad|Hydroshift|Capellix|Elite Capellix'
$psuWords = 'PSU|Power Supply|HX\d{3,4}i|RM\d{3,4}i|AX\d{3,4}i|HXi|RMi|AXi|NZXT E\d{3}|Toughpower|Dark Power'
# Cameras, microphones, speakers, docks' network cards, keyboards and mice are never inside the case.
$notCaseClasses = '^(Camera|Image|MEDIA|AudioEndpoint|Net|Bluetooth|Keyboard|Mouse|Printer|DiskDrive|WPD|SmartCardReader|Biometric)$'
$seen = @{}
$pnpAll = @(Get-CimInstance Win32_PnPEntity)
$r.usb = @($pnpAll | Where-Object { "$($_.PNPDeviceID)" -match '^USB\\VID_[0-9A-F]{4}&PID_[0-9A-F]{4}' } | ForEach-Object {
  $id = "$($_.PNPDeviceID)"
  $vid = $id.Substring(8, 4); $pid4 = $id.Substring(17, 4); $key = "$vid`:$pid4"
  if (-not $seen.ContainsKey($key) -and "$($_.Name)" -notmatch 'Root Hub|Generic USB Hub|Generic SuperSpeed USB Hub|Host Controller') {
    $seen[$key] = 1
    $bus = (Get-PnpDeviceProperty -InstanceId $id -KeyName 'DEVPKEY_Device_BusReportedDeviceDesc').Data
    $vendor = $vendors[$vid]
    $maker = Clean $_.Manufacturer; if ($maker -match '^\(Standard') { $maker = $null }
    # A composite device (webcam, mic) has child devices with the real class: check those too.
    $classes = @("$($_.PNPClass)") + @($pnpAll | Where-Object { "$($_.PNPDeviceID)".StartsWith("USB\VID_$vid&PID_$pid4&MI_") } | ForEach-Object { "$($_.PNPClass)" })
    $notCase = [bool](@($classes | Where-Object { $_ -match $notCaseClasses }).Count)
    $text = "$($_.Name) $bus $maker $vendor"
    [ordered]@{ vidpid = $key; vendor = $vendor; name = Clean $_.Name; busName = Clean $bus; maker = $maker; class = "$($_.PNPClass)"
                likelyCoolingOrRgb = [bool](-not $notCase -and (($vendor -and $vendor -match $caseVendors) -or $text -match $coolingWords))
                looksLikePsu = [bool](-not $notCase -and $text -match $psuWords) } } })

# ---- fan and RGB software, and where its settings live on disk
$r.software = @(Get-ItemProperty 'HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*', 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*' |
  Where-Object { $_.DisplayName -match 'iCUE|Corsair|NZXT|CAM|L-Connect|Lian|SignalRGB|OpenRGB|Thermaltake|TT RGB|Cooler Master|MasterPlus|Deepcool|Arctic|be quiet|Fractal|Phanteks|HYTE|Nexus|Armoury|Aura|Mystic|MSI Center|RGB Fusion|Gigabyte Control|Polychrome|FanControl|CPUID|CPU-Z|HWiNFO|HWMonitor' } |
  Sort-Object DisplayName -Unique | ForEach-Object { [ordered]@{ name = $_.DisplayName; version = $_.DisplayVersion } })

# SignalRGB's own folders (VortxEngine, WhirlwindFX) hold its library of every device it supports,
# not this PC's devices, so they are left out here. Its real setup is in the registry (below).
$cfgDirs = "$env:APPDATA\Corsair\CUE5", "$env:APPDATA\Corsair\CUE4", "$env:APPDATA\L-Connect-3", "$env:LOCALAPPDATA\L-Connect-3", "$env:LOCALAPPDATA\Lian-Li",
           "$env:ProgramData\Lian-Li", "$env:APPDATA\NZXT CAM", "$env:APPDATA\OpenRGB",
           "${env:ProgramFiles(x86)}\FanControl\Configurations", "$env:ProgramFiles\FanControl\Configurations", "$env:LOCALAPPDATA\FanControl"
$libraryDirs = '\\(Plugins?|Library|Devices?Library|Resources|Components|Cache|app-[\d.]+)\\'
$r.settingsFiles = @(foreach ($d in $cfgDirs) {
  if ($d -and (Test-Path $d)) {
    Get-ChildItem $d -Recurse -File | Where-Object { $_.Length -lt 2MB -and $_.Extension -match '^\.(json|ini|cfg|config|xml|orp|cueprofile)$' -and $_.Name -notmatch 'log|crash' -and $_.FullName -notmatch $libraryDirs } |
      Sort-Object LastWriteTime -Descending | Select-Object -First 25 | ForEach-Object { [ordered]@{ path = $_.FullName; kb = [math]::Ceiling($_.Length / 1KB); changed = $_.LastWriteTime.ToString('yyyy-MM-dd') } } } })

# SignalRGB keeps the devices it found on this PC, and how each channel is set up, in the registry.
$sr = 'HKCU:\Software\WhirlwindFX\SignalRgb\devices'
if (Test-Path $sr) {
  $r.signalRgb = @(@(Get-Item $sr) + @(Get-ChildItem $sr -Recurse) | Select-Object -First 200 | ForEach-Object {
    $p = Get-ItemProperty $_.PSPath; $vals = [ordered]@{}
    foreach ($n in $p.PSObject.Properties.Name) {
      if ($n -match '^PS(Path|ParentPath|ChildName|Drive|Provider)$' -or $n -match 'serial|guid|uuid|token|path') { continue }
      $v = $p.$n
      if ($v -is [string] -or $v -is [int] -or $v -is [long] -or $v -is [bool]) { if ("$v".Length -le 120) { $vals[$n] = Mask $v } } }
    [ordered]@{ key = Mask ($_.Name -replace '^.*\\SignalRgb\\devices\\?', ''); values = $vals } } | Where-Object { $_.key -or $_.values.Count })
}

# FanControl names every fan header, and people often name them by position ("Top 1", "Rad").
# Its default names ("System Fan #1", "Pump Fan", "Fan Control #3") are the board's headers, not
# fans, so they don't count as knowing the fans.
$fc = "${env:ProgramFiles(x86)}\FanControl\Configurations\userConfig.json", "$env:ProgramFiles\FanControl\Configurations\userConfig.json" | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
$fanNamed = $false
if ($fc) {
  $m = (Get-Content $fc -Raw | ConvertFrom-Json).Main
  $fcFans = @($m.FanSensors | ForEach-Object { $_.Name }); $fcControls = @($m.Controls | ForEach-Object { $_.Name })
  $defaultFan = '^(System Fan|CPU Fan|CPU Optional Fan|Pump Fan|Pump|Chassis Fan|SYS_FAN|CPU_FAN|CHA_FAN|Fan|Fan Control|Control|GPU( Fan)?|GPU Fan Control|AIO Pump|W_PUMP|PUMP)\s*[#_]?\s*\d*$'
  $named = @(($fcFans + $fcControls) | Where-Object { $_ -and $_ -notmatch $defaultFan -and $_ -notmatch '^((Fan|Control)\s*#?\d*\s*-\s*)?(NVIDIA|AMD|Radeon|GeForce|Intel)' })   # "Fan 1 - NVIDIA ..." is FanControl's default GPU fan name
  $fanNamed = $named.Count -gt 0
  $r.fanControl = [ordered]@{ fans = $fcFans; controls = $fcControls; namedByUser = $named } }

# ---- helper tools already on this PC (SKILL.md step 1 says when the agent may run them).
# Board makers ship their own CPU-Z builds ("CPU-Z MSI", "CPU-Z ROG"), so look in every CPUID folder.
$tools = [ordered]@{}
$cpuz = foreach ($d in "$env:ProgramFiles\CPUID", "${env:ProgramFiles(x86)}\CPUID") {
  if ($d -and (Test-Path $d)) { Get-ChildItem $d -Directory | Where-Object { $_.Name -match 'CPU-Z' } | ForEach-Object {
    foreach ($exe in 'cpuz_x64.exe', 'cpuz.exe') { $f = Join-Path $_.FullName $exe; if (Test-Path $f) { $f; break } } } } }
if ($cpuz) { $tools.cpuz = @($cpuz)[0] }
foreach ($p in "$env:ProgramFiles\OpenRGB\OpenRGB.exe", "${env:ProgramFiles(x86)}\OpenRGB\OpenRGB.exe", "$env:LOCALAPPDATA\Programs\OpenRGB\OpenRGB.exe") { if ($p -and (Test-Path $p)) { $tools.openrgb = $p; break } }
foreach ($p in "$env:ProgramFiles\HWiNFO64\HWiNFO64.exe", "${env:ProgramFiles(x86)}\HWiNFO64\HWiNFO64.exe", "$env:ProgramFiles\HWiNFO32\HWiNFO32.exe") { if ($p -and (Test-Path $p)) { $tools.hwinfo = $p; break } }
$r.tools = $tools

# ---- what is still missing, so the agent knows what to ask (one question at a time)
$usbAll = @($r.usb)
$missing = New-Object System.Collections.ArrayList
if (-not $r.maybePrebuilt) { [void]$missing.Add('case: maker, model, colour, reversed or standard layout') }
if (-not ($usbAll | Where-Object { $_.looksLikePsu })) { [void]$missing.Add('power supply: maker, model, wattage') }
if (-not ($usbAll | Where-Object { $_.likelyCoolingOrRgb -and "$($_.name) $($_.busName)" -match 'Kraken|AIO|Liquid|Pump|Capellix|Galahad|Hydroshift|H\d{3}i' })) { [void]$missing.Add('CPU cooler: AIO or air, model, radiator size and where it is mounted') }
if (-not $fanNamed) { [void]$missing.Add('fans: model, how many, and where (top, side, bottom, rear)') }
if ($r.signalRgb) { [void]$missing.Add('RGB colours and effect: read signalRgb and the settings files first') }
elseif (@($r.settingsFiles).Count -gt 0) { [void]$missing.Add('RGB colours and effect: read the settings files first') }
else { [void]$missing.Add('RGB colours and effect (no lighting app settings found)') }
if (@($r.ram | Where-Object { -not $_.partNumber }).Count -gt 0) { [void]$missing.Add('RAM kit model: part number is blank in Windows (CPU-Z SPD tab has it)') }
else { [void]$missing.Add('RAM series and RGB or not: look up the partNumber first; if it fits more than one series (G.Skill F5- numbers do), ask') }
if (@($r.ram | Where-Object { -not $_.maker }).Count -gt 0) { [void]$missing.Add('RAM maker: not in Windows and not known from the part number') }
if (@($cards | Where-Object { -not $_.boardPartner }).Count -gt 0) { [void]$missing.Add('GPU maker: the board partner id is not in the script list, look it up') }
if ($cards.Count -gt 0) { [void]$missing.Add('GPU card design (which model of that maker, for its look): the ids give maker and chip only; try boardPartnerModelId, else ask') }
$r.stillNeeded = @($missing)

# ---- write the JSON and print a short summary
$dir = Split-Path $Out -Parent
if (-not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }
$json = $r | ConvertTo-Json -Depth 6
$json | Set-Content -Path $Out -Encoding UTF8

# EDID names often start with the maker code ("LEN T27h-20"); print "Lenovo T27h-20", not "LEN LEN T27h-20".
$monLines = @($r.monitors | ForEach-Object {
  $code = "$($_.maker)"; $full = $_.makerName; if (-not $full) { $full = $code }
  $n = "$($_.name)"; if ($code -and $n.StartsWith("$code ")) { $n = $n.Substring($code.Length + 1) }
  "$full $n ~$($_.inchesApprox) in" })

"Wrote $Out"
"Board:    $($r.board.maker) $($r.board.model)"
"CPU:      $(($r.cpu | ForEach-Object { $_.name }) -join ', ')"
"RAM:      $(($r.ram | ForEach-Object { "$($_.gb) GB $($_.maker) $($_.partNumber)" }) -join ' | ')"
"GPU:      $(($cards | ForEach-Object { "$($_.name) ($($_.boardPartner), $($_.vramGB) GB)" }) -join ' | ')$(if (@($r.gpu | Where-Object { $_.integrated }).Count) { '   (plus the CPU''s built-in graphics, not a card)' })"
"Drives:   $(($r.drives | ForEach-Object { "$($_.name) $($_.gb) GB" }) -join ' | ')"
"Monitors: $($monLines -join ' | ')"
"Screens:  $(($r.displays | ForEach-Object { "$($_.monitor) $($_.resolution) @ $($_.hz) Hz" }) -join ' | ')"
"Cooling and RGB over USB: $(($usbAll | Where-Object { $_.likelyCoolingOrRgb } | ForEach-Object { if ($_.busName) { $_.busName } else { $_.name } }) -join ' | ')"
"Software: $(($r.software | ForEach-Object { $_.name }) -join ', ')"
"Settings files: $(@($r.settingsFiles).Count)   SignalRGB devices: $(@($r.signalRgb).Count)   Tools found: $(@($r.tools.Keys) -join ', ')"
""
"Still needed:"
$r.stillNeeded | ForEach-Object { "  - $_" }

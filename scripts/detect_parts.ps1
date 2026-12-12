# detect_parts.ps1 - read what Windows can see about this PC, for the 3D showcase.
# Run in PowerShell:  powershell -ExecutionPolicy Bypass -File scripts\detect_parts.ps1
# Read-only. It prints to the screen and writes nothing. It skips serial numbers on purpose.
#
# Windows can see the board, CPU, GPU, RAM, drives and monitors. It cannot see the case,
# the power supply, the CPU cooler or (usually) the fans: ask the user for those, or read
# their fan/RGB software (iCUE, L-Connect, FanControl, SignalRGB) as the sections below try.

$o = [ordered]@{}
$o.System   = Get-CimInstance Win32_ComputerSystem | Select-Object Manufacturer, Model, SystemType
$o.Board    = Get-CimInstance Win32_BaseBoard | Select-Object Manufacturer, Product, Version
$o.BIOS     = Get-CimInstance Win32_BIOS | Select-Object Manufacturer, SMBIOSBIOSVersion
$o.CPU      = Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors, SocketDesignation
$o.RAM      = Get-CimInstance Win32_PhysicalMemory | Select-Object Manufacturer, PartNumber, @{n='GB';e={[math]::Round($_.Capacity/1GB)}}, Speed, ConfiguredClockSpeed, DeviceLocator
$o.GPU      = Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion, VideoProcessor
$o.Disks    = Get-PhysicalDisk | Select-Object FriendlyName, MediaType, BusType, @{n='GB';e={[math]::Round($_.Size/1GB)}}
$o.Monitors = Get-CimInstance -Namespace root\wmi WmiMonitorID -ErrorAction SilentlyContinue | ForEach-Object {
                (($_.ManufacturerName | Where-Object {$_} | ForEach-Object {[char]$_}) -join '') + ' ' +
                (($_.UserFriendlyName | Where-Object {$_} | ForEach-Object {[char]$_}) -join '') }
$o.CoolingUSB = Get-PnpDevice -PresentOnly -Class USB,HIDClass -ErrorAction SilentlyContinue |
                Where-Object {$_.FriendlyName -match 'AIO|Cooler|Corsair|NZXT|Lian|RGB|Kraken|iCUE|Fan|Hub|Controller' -and
                              $_.FriendlyName -notmatch 'Root Hub|Generic USB Hub|Host Controller|game controller'} |
                Select-Object -Unique FriendlyName
$o.Keys | ForEach-Object { "== $_"; $o[$_] | Format-List | Out-String -Width 200 }

"== GPU board partner (PCI subsystem id: the SUBSYS_xxxxyyyy part; yyyy is the card maker's vendor id)"
Get-PnpDevice -PresentOnly -Class Display | Select-Object FriendlyName, InstanceId | Format-List | Out-String -Width 250

"== Installed fan / RGB / cooling software"
Get-ItemProperty HKLM:\Software\Microsoft\Windows\CurrentVersion\Uninstall\*,
                 HKLM:\Software\WOW6432Node\Microsoft\Windows\CurrentVersion\Uninstall\*,
                 HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\* -ErrorAction SilentlyContinue |
  Where-Object {$_.DisplayName -match 'iCUE|Corsair|NZXT|\bCAM\b|L-Connect|Lian|SignalRGB|OpenRGB|Thermaltake|Cooler Master|Deepcool|Arctic|be quiet|Fractal|Phanteks|HYTE|Armoury|Mystic|MSI Center|FanControl'} |
  Select-Object -Unique DisplayName | Format-Table -AutoSize | Out-String -Width 200

"== Fan / RGB config folders found (read the small JSON files inside to count fans and their models)"
$dirs = "$env:APPDATA\Corsair\CUE5", "$env:APPDATA\L-Connect-3", "$env:LOCALAPPDATA\L-Connect-3", "$env:LOCALAPPDATA\Lian-Li",
        "C:\ProgramData\Lian-Li", "$env:LOCALAPPDATA\VortxEngine", "$env:APPDATA\WhirlwindFX",
        "C:\Program Files (x86)\FanControl\Configurations", "C:\Program Files\FanControl\Configurations"
foreach ($d in $dirs) {
  if (Test-Path $d) {
    "## $d"
    Get-ChildItem $d -Recurse -File -ErrorAction SilentlyContinue |
      Where-Object {$_.Length -lt 2MB -and $_.Extension -match 'json|ini|cfg|xml'} |
      Select-Object -First 30 Name, Length | Format-Table -AutoSize | Out-String -Width 200
  }
}

$fc = "C:\Program Files (x86)\FanControl\Configurations\userConfig.json", "C:\Program Files\FanControl\Configurations\userConfig.json" |
      Where-Object {Test-Path $_} | Select-Object -First 1
if ($fc) {
  "== FanControl: fans and controls"
  (Get-Content $fc -Raw | ConvertFrom-Json).Main | ForEach-Object {
    $_.Controls | Select-Object Name, Identifier
    $_.FanSensors | Select-Object Name, Identifier } | Format-Table -AutoSize | Out-String -Width 200
}

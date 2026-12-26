$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$exe = (Resolve-Path -LiteralPath "$root\release\Desktop\Singularity.exe").Path
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
if (-not $desktop) { throw 'Windows Desktop folder is unavailable.' }
$link = Join-Path $desktop 'Singularity.lnk'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($link)
$preview = $shortcut.TargetPath -eq "$root\release\Singularity\Singularity.exe" -and !$shortcut.Arguments -and $shortcut.Description -eq 'Open the Singularity gravity sandbox'
if ((Test-Path -LiteralPath $link) -and !$preview) {
  if ($shortcut.TargetPath -ne $exe -or $shortcut.Arguments) {
    throw 'A different Singularity shortcut already exists. It has been left in place.'
  }
} else {
  $shortcut.TargetPath = $exe
  $shortcut.WorkingDirectory = Split-Path -Parent $exe
  $shortcut.IconLocation = $exe + ',0'
  $shortcut.Description = 'Open the Singularity gravity sandbox'
  $shortcut.Save()
}
$saved = $shell.CreateShortcut($link)
if ($saved.TargetPath -ne $exe -or $saved.Arguments -or !(Test-Path -LiteralPath $link)) { throw 'Shortcut verification failed.' }
Write-Output "Verified $link"
Write-Output "Target $exe"

# Keep optional camera practice beside the app, off the Windows desktop.
$practicePath = Join-Path (Split-Path -Parent $exe) 'Hand Check.lnk'
$practice = $shell.CreateShortcut($practicePath)
if (!(Test-Path -LiteralPath $practicePath)) {
  $practice.TargetPath = $exe
  $practice.WorkingDirectory = Split-Path -Parent $exe
  $practice.Arguments = '--hands'
  $practice.IconLocation = $exe + ',0'
  $practice.Description = 'Open guided hand practice with the camera off'
  $practice.Save()
}
$saved = $shell.CreateShortcut($practicePath)
if ($saved.TargetPath -ne $exe -or $saved.Arguments -ne '--hands') { throw 'A different hand check shortcut was left unchanged.' }
Write-Output "Verified $practicePath"

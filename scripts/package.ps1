$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$build = Join-Path $root ('.browser-check\bundle-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path "$build\scripts" | Out-Null
New-Item -ItemType Directory -Path "$build\docs" | Out-Null
New-Item -ItemType Directory -Path "$root\release" -Force | Out-Null
foreach ($required in 'index.html','diagnostics.html','licenses\three-MIT.txt','licenses\mediapipe-NOTICE.txt') {
  if (-not (Test-Path -LiteralPath "dist\$required")) { throw "Missing $required. Run npm.cmd run assets and npm.cmd run build first." }
}
if (!(Get-ChildItem -Path 'dist\assets\vision-*\models\hand_landmarker.task')) { throw 'Missing versioned hand assets' }
New-Item -ItemType Directory -Path "$build\dist" | Out-Null
Copy-Item -LiteralPath dist\index.html,dist\diagnostics.html,dist\first-light.jpg,dist\orbit.svg,dist\assets,dist\licenses -Destination "$build\dist" -Recurse
Copy-Item -LiteralPath scripts\headers.json,scripts\serve.mjs -Destination "$build\scripts"
Copy-Item -LiteralPath scripts\start.cmd -Destination "$build\Start Singularity.cmd"
Copy-Item -LiteralPath README.md -Destination $build
Copy-Item -LiteralPath docs\screenshots,docs\benchmark.json -Destination "$build\docs" -Recurse
foreach ($measurement in 'recording.json','auto.json','remnants.json','lava.json') {
  if (Test-Path -LiteralPath "docs\$measurement") {
    Copy-Item -LiteralPath "docs\$measurement" -Destination "$build\docs"
  }
}
$zip = Join-Path $root 'release\Singularity-Windows.zip'
$staged = "$build.zip"
Compress-Archive -Path "$build\*" -DestinationPath $staged
Copy-Item -LiteralPath $staged -Destination $zip -Force
Get-Item -LiteralPath $zip | Select-Object FullName,Length

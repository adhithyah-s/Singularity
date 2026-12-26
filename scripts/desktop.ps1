param([switch]$Check,[switch]$VerifyOnly)
$ErrorActionPreference='Stop'
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$cache=Join-Path $root '.browser-check'
$folder=Join-Path $cache ('desktop-'+[Guid]::NewGuid().ToString('N'))
$out=Join-Path $folder 'Singularity'
$sdk=Join-Path $folder 'sdk'
$site=Join-Path $folder 'site'
$release=Join-Path $root 'release'
New-Item -Type Directory -Force -Path $out,$sdk,$release,"$site\mediapipe\wasm","$out\licenses" | Out-Null
$env:TEMP=$folder
$env:TMP=$folder
$version='1.0.3537.50'
$archive=Join-Path $cache "webview2-$version.zip"
if(!(Test-Path -LiteralPath $archive)){
  curl.exe -fsSL -o "$folder\sdk.zip" "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg"
  if($LASTEXITCODE){throw 'Could not get the WebView2 SDK from NuGet'}
  Copy-Item -LiteralPath "$folder\sdk.zip" -Destination $archive
}
. "$PSScriptRoot\desktop-hash.ps1"
if((Get-SingularityFileDigest $archive) -ne '5EA526BBD728ADDA0DA4D31219267E96460494A427E4894C4E09D9F320F4B9AA'){throw 'Unexpected WebView2 package checksum'}
tar.exe -xf $archive -C $sdk lib/net462/Microsoft.Web.WebView2.Core.dll lib/net462/Microsoft.Web.WebView2.WinForms.dll runtimes/win-x64/native/WebView2Loader.dll LICENSE.txt NOTICE.txt
if($LASTEXITCODE){throw 'SDK extraction failed'}
Copy-Item -Path "$sdk\lib\net462\*.dll","$sdk\runtimes\win-x64\native\WebView2Loader.dll" -Destination $out
Copy-Item -LiteralPath "$sdk\LICENSE.txt" -Destination "$out\licenses\WebView2-License.txt"
Copy-Item -LiteralPath "$sdk\NOTICE.txt" -Destination "$out\licenses\WebView2-Notice.txt"
Copy-Item -Path dist\licenses\* -Destination "$out\licenses" -Recurse
Copy-Item -LiteralPath dist\index.html,dist\diagnostics.html,dist\orbit.svg,dist\assets,dist\models -Destination $site -Recurse
Copy-Item -Path dist\mediapipe\wasm\vision_* -Destination "$site\mediapipe\wasm"
Copy-Item -LiteralPath desktop\README.txt -Destination $out
$policy=(Get-Content scripts\headers.json -Raw|ConvertFrom-Json).PSObject.Properties | ForEach-Object { $_.Name+': '+$_.Value }
[IO.File]::WriteAllText("$folder\headers.txt",($policy -join [Environment]::NewLine),[Text.Encoding]::ASCII)
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::CreateFromDirectory($site,"$folder\site.zip")
# Rasterize the ringed-planet mark at Windows taskbar and desktop sizes.
Add-Type -AssemblyName System.Drawing
$icon=New-Object System.IO.BinaryWriter([IO.File]::Create("$folder\app.ico"))
$sizes=@(16,24,32,48,64,128,256)
$icon.Write([int16]0);$icon.Write([int16]1);$icon.Write([int16]$sizes.Count)
$offset=6+16*$sizes.Count
$images=foreach($n in $sizes){
  $bmp=New-Object Drawing.Bitmap($n,$n)
  $g=[Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode='AntiAlias'
  $g.ScaleTransform($n/44.0,$n/44.0)
  $g.TranslateTransform(22,22)
  $g.RotateTransform(-30)
  $pen=New-Object Drawing.Pen([Drawing.Color]::FromArgb(157,225,255),2)
  $fill=New-Object Drawing.SolidBrush([Drawing.Color]::FromArgb(9,26,53))
  $g.FillEllipse($fill,-16,-16,32,32)
  $g.DrawEllipse($pen,-14,-14,28,28)
  $pen.Color=[Drawing.Color]::White
  $g.DrawEllipse($pen,-21,-5,42,10)
  $fill.Color=[Drawing.Color]::FromArgb(255,188,102)
  $g.FillEllipse($fill,13,-7,7,7)
  $stream=New-Object IO.MemoryStream
  $bmp.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
  $icon.Write([byte]($n%256));$icon.Write([byte]($n%256));$icon.Write([int16]0)
  $icon.Write([int16]1);$icon.Write([int16]32);$icon.Write([int]$stream.Length);$icon.Write([int]$offset)
  $offset+=$stream.Length
  $stream
  $pen.Dispose();$fill.Dispose();$g.Dispose();$bmp.Dispose()
}
foreach($image in $images){$icon.Write($image.ToArray());$image.Dispose()}
$icon.Dispose()
$exe=Join-Path $out 'Singularity.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /target:winexe /platform:x64 /optimize+ "/out:$exe" "/win32icon:$folder\app.ico" "/resource:$folder\site.zip,site.zip" "/resource:$folder\headers.txt,headers.txt" /r:System.IO.Compression.dll /r:System.Windows.Forms.dll /r:System.Drawing.dll "/r:$out\Microsoft.Web.WebView2.Core.dll" "/r:$out\Microsoft.Web.WebView2.WinForms.dll" desktop\Singularity.cs
if($LASTEXITCODE){throw 'Compilation failed'}
Write-Output "Built $exe"
if($Check -or $VerifyOnly){
  $process=Start-Process -FilePath $exe -ArgumentList '--self-test' -PassThru -WindowStyle Hidden
  if(!$process.WaitForExit(270000)){throw 'Desktop check timed out'}
  Get-Content "$out\self-test.log"
  if($process.ExitCode -ne 0){throw 'Desktop check failed'}
  Move-Item -LiteralPath "$out\self-test.log" -Destination $folder
}
if($VerifyOnly){return}
[IO.Compression.ZipFile]::CreateFromDirectory($out,"$folder\desktop.zip")
Copy-Item -LiteralPath "$folder\desktop.zip" -Destination "$release\Singularity-Desktop-x64.zip" -Force
New-Item -ItemType Directory -Path "$release\Desktop" -Force | Out-Null
if(Get-Process -Name Singularity -ErrorAction SilentlyContinue | Where-Object {$_.Path -eq "$release\Desktop\Singularity.exe"}){
  Write-Warning 'The desktop app is running. The ZIP is ready. Close the app and rebuild to refresh the shortcut copy.'
} else {
  Copy-Item -Path "$out\*" -Destination "$release\Desktop" -Recurse -Force
}
Get-Item -LiteralPath "$release\Singularity-Desktop-x64.zip","$release\Desktop\Singularity.exe" | Select-Object Name,Length

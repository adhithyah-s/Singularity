$ErrorActionPreference='Stop'
. "$PSScriptRoot\desktop-hash.ps1"
$root=Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$dir=Join-Path $root ('.browser-check\extracted desktop '+[Guid]::NewGuid().ToString('N'))
$env:TEMP=$dir
$env:TMP=$dir
Add-Type -AssemblyName System.IO.Compression.FileSystem
[IO.Compression.ZipFile]::ExtractToDirectory("$root\release\Singularity-Desktop-x64.zip",$dir)
foreach($file in 'Singularity.exe','WebView2Loader.dll','Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','licenses\WebView2-License.txt','licenses\WebView2-Notice.txt','licenses\three-MIT.txt','licenses\mediapipe-NOTICE.txt'){
  if((Get-SingularityFileDigest "$dir\$file") -ne (Get-SingularityFileDigest "$root\release\Desktop\$file")){throw "File mismatch in archive for $file"}
}
# Launch from a different working directory. Hide Node from the test process.
$env:Path="$env:WINDIR\System32;$env:WINDIR"
foreach($pass in 1,2){
  $p=Start-Process -FilePath "$dir\Singularity.exe" -WorkingDirectory $root -ArgumentList '--self-test' -WindowStyle Hidden -PassThru
  if(!$p.WaitForExit(270000)){throw "Launch $pass timed out"}
  $log=Get-Content -LiteralPath "$dir\self-test.log"
  $log
  if($p.ExitCode -ne 0 -or $log -notcontains 'Passed desktop check without permissions'){throw "Failed desktop launch $pass"}
  Move-Item -LiteralPath "$dir\self-test.log" -Destination "$dir\pass-$pass.log"
}
Write-Output 'Verified two starts from the extracted ZIP with Node absent from PATH.'

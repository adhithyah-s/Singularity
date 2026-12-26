function Get-SingularityFileDigest([string]$Path) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $stream = [System.IO.File]::OpenRead($Path)
  try {
    return [BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-','')
  } finally {
    $stream.Dispose()
    $sha.Dispose()
  }
}

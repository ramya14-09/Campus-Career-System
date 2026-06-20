$sshDir = "$env:USERPROFILE\\.ssh"
if (!(Test-Path $sshDir)) { New-Item -ItemType Directory -Path $sshDir | Out-Null }
$keyPath = Join-Path $sshDir 'id_ed25519'
if (!(Test-Path ($keyPath + '.pub'))) {
  ssh-keygen -t ed25519 -f $keyPath -N "" -C "ramya14-09@users.noreply.github.com"
}
if (Test-Path ($keyPath + '.pub')) {
  $out = Get-Content ($keyPath + '.pub') -Raw
  $out | Out-File -FilePath "$env:TEMP\\pubkey_output.txt" -Encoding utf8
  Write-Output "PUBKEY_WRITTEN:$env:TEMP\\pubkey_output.txt"
} else {
  Write-Output "ERROR_KEY_NOT_FOUND"
}
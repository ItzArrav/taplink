param(
  [string]$SshHost = "ec2-ubuntu",
  [string]$RemoteDir = "/home/ubuntu/taplink"
)

$ErrorActionPreference = "Stop"

$projectRoot = Split-Path -Parent $PSScriptRoot
$archive = Join-Path $env:TEMP "taplink-source.tar"

if (Test-Path $archive) {
  Remove-Item $archive -Force
}

Push-Location $projectRoot
try {
  tar `
    --exclude node_modules `
    --exclude .next `
    --exclude .cache `
    --exclude supabase `
    --exclude .env `
    --exclude .env.local `
    -cf $archive .
} finally {
  Pop-Location
}

ssh $SshHost "mkdir -p $RemoteDir"
scp $archive "${SshHost}:/tmp/taplink-source.tar"
ssh $SshHost "tar -xf /tmp/taplink-source.tar -C $RemoteDir && rm /tmp/taplink-source.tar"
ssh $SshHost "cd $RemoteDir && docker compose -f docker-compose.ec2.yml up -d --build"

Write-Host "TapLink deployed to $SshHost at $RemoteDir"

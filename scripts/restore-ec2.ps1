param(
  [string]$SshHost = "ec2-ubuntu",
  [string]$RemoteDir = "/home/ubuntu/taplink",
  [Parameter(Mandatory = $true)]
  [string]$BackupFile
)

ssh $SshHost "cd $RemoteDir && docker compose -f docker-compose.ec2.yml exec -T postgres psql -U taplink -d taplink < $BackupFile"

param(
  [string]$SshHost = "ec2-ubuntu",
  [string]$RemoteDir = "/home/ubuntu/taplink",
  [string]$BackupDir = "/home/ubuntu/taplink-backups"
)

ssh $SshHost "mkdir -p $BackupDir && cd $RemoteDir && docker compose -f docker-compose.ec2.yml exec -T postgres pg_dump -U taplink -d taplink --clean --if-exists > $BackupDir/taplink-\$(date +%Y%m%d-%H%M%S).sql"
ssh $SshHost "ls -lt $BackupDir | head -n 10"

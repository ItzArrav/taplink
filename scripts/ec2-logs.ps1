param(
  [string]$SshHost = "ec2-ubuntu",
  [string]$RemoteDir = "/home/ubuntu/taplink",
  [string]$Service = "app"
)

ssh $SshHost "cd $RemoteDir && docker compose -f docker-compose.ec2.yml logs -f $Service"

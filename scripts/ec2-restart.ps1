param(
  [string]$SshHost = "ec2-ubuntu",
  [string]$RemoteDir = "/home/ubuntu/taplink"
)

ssh $SshHost "cd $RemoteDir && docker compose -f docker-compose.ec2.yml restart"

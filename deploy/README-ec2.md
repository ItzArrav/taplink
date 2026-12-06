# TapLink on EC2

This setup runs the whole app on one EC2 instance:

- **Next.js app** — Docker container on port `3001`, proxied by Nginx or Caddy
- **Postgres 18** — Docker container bound to `127.0.0.1:5432` only
- **Prisma migrations** — applied automatically on startup
- **Seed data** — demo users, venue, tables, and menu are inserted idempotently

## Requirements on the EC2 instance

- Ubuntu 20.04+ / 22.04+ / 24.04+
- Docker
- Docker Compose v2 (`docker compose`)

## Files

| File | Purpose |
| --- | --- |
| `Dockerfile` | Multi-stage production build for the Next.js app |
| `docker-compose.ec2.yml` | App + Postgres stack for EC2 |
| `prisma/schema.prisma` | Plain Postgres schema |
| `prisma/migrations/` | Database migrations |
| `deploy/nginx-taplink-http.conf` | HTTP-only bootstrap config for Certbot |
| `deploy/nginx-taplink.conf` | Full HTTPS Nginx config for `taplink-demo.duckdns.org` |
| `deploy/Caddyfile` | Caddy reverse-proxy sample with automatic TLS |
| `deploy/duckdns-update.sh` | DuckDNS update snippet using `<YOUR_EC2_IP>` |
| `prisma/seed.ts` | Demo users, venue, tables, and menu |
| `scripts/deploy-ec2.ps1` | Package, upload, and start the stack from Windows |

## Deploy from this machine

```powershell
.\scripts\deploy-ec2.ps1
```

The script:

1. Packages the source code
2. Uploads it to `/home/ubuntu/taplink`
3. Runs `docker compose -f docker-compose.ec2.yml up -d --build`

## Run on the EC2 instance directly

```bash
cd /home/ubuntu/taplink
docker compose -f docker-compose.ec2.yml up -d --build
```

## Useful commands

```powershell
# Follow app logs
.\scripts\ec2-logs.ps1

# Follow Postgres logs
ssh ec2-ubuntu "cd /home/ubuntu/taplink && docker compose -f docker-compose.ec2.yml logs -f postgres"

# Restart the stack
.\scripts\ec2-restart.ps1

# Stop the stack
.\scripts\ec2-stop.ps1

# Back up the database to /home/ubuntu/taplink-backups
.\scripts\backup-ec2.ps1

# Restore a backup
.\scripts\restore-ec2.ps1 -BackupFile /home/ubuntu/taplink-backups/taplink-20261202-120000.sql
```

## DuckDNS + reverse proxy

The public hostname is `taplink-demo.duckdns.org`. Keep the app on `0.0.0.0:3001`
and terminate TLS at Nginx or Caddy on the same instance.

The proxy must forward `Host`, `X-Forwarded-Proto`, and `X-Forwarded-Host`
(the Nginx sample does). Auth and guest cookies are marked `Secure` only when
the real request is HTTPS, so the same container works through DuckDNS and via
`http://127.0.0.1:3001` for local checks. Redirects and generated links also
stay on the local origin when accessed locally.

1. Point DuckDNS at the instance. Replace the placeholders first:

```bash
DUCKDNS_TOKEN=<YOUR_DUCKDNS_TOKEN> EC2_IP=<YOUR_EC2_IP> ./deploy/duckdns-update.sh
dig +short taplink-demo.duckdns.org
# Must equal <YOUR_EC2_IP>.
```

Install the updater and cron so the record follows an elastic/public IP:

```bash
sudo install -m 755 deploy/duckdns-update.sh /usr/local/bin/taplink-duckdns
sudo tee /etc/cron.d/taplink-duckdns >/dev/null <<'CRON'
*/5 * * * * root DUCKDNS_DOMAIN=taplink DUCKDNS_TOKEN=<YOUR_DUCKDNS_TOKEN> EC2_IP=<YOUR_EC2_IP> /usr/local/bin/taplink-duckdns
CRON
```

2. Install Nginx + Certbot and start with the HTTP-only bootstrap config:

```bash
sudo apt-get update && sudo apt-get install -y nginx certbot python3-certbot-nginx
sudo mkdir -p /var/www/certbot
sudo cp deploy/nginx-taplink-http.conf /etc/nginx/sites-available/taplink-demo.duckdns.org
sudo ln -sfn /etc/nginx/sites-available/taplink-demo.duckdns.org /etc/nginx/sites-enabled/taplink-demo.duckdns.org
sudo rm -f /etc/nginx/sites-enabled/default
sudo nginx -t && sudo systemctl enable --now nginx && sudo systemctl reload nginx

# Verify the HTTP proxy before requesting TLS.
curl -H 'Host: taplink-demo.duckdns.org' -I http://127.0.0.1/
```

3. Obtain TLS, then install the full HTTPS config:

```bash
sudo certbot --nginx -d taplink-demo.duckdns.org --redirect --agree-tos \
  -m <YOUR_EMAIL> --non-interactive
sudo cp deploy/nginx-taplink.conf /etc/nginx/sites-available/taplink-demo.duckdns.org
sudo nginx -t && sudo systemctl reload nginx
sudo certbot renew --dry-run
```

If using Caddy instead:

```bash
sudo apt-get install -y caddy
sudo cp deploy/Caddyfile /etc/caddy/Caddyfile
sudo systemctl reload caddy
```

4. Set `.env` next to `docker-compose.ec2.yml`:

```dotenv
NEXT_PUBLIC_APP_URL=https://taplink-demo.duckdns.org
NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASSWORD=
SMTP_SECURE=false
SMTP_FROM="TapLink <no-reply@example.com>"
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=
```

5. Recreate the app so the new public URL is baked into the build:

```bash
docker compose -f docker-compose.ec2.yml up -d --build
```

### Magic-link email

Resend SMTP is recommended:

```dotenv
SMTP_HOST=smtp.resend.com
SMTP_PORT=587
SMTP_USER=resend
SMTP_PASSWORD=re_your_resend_api_key
SMTP_SECURE=false
SMTP_FROM="TapLink <no-reply@your-verified-domain.com>"
```

The app tries SMTP first. If SMTP is missing or fails and `RESEND_API_KEY` is
set, it falls back to the Resend API. `EMAIL_FROM` can override the sender.

```dotenv
RESEND_API_KEY=re_your_resend_api_key
EMAIL_FROM="TapLink <no-reply@your-verified-domain.com>"
MAGIC_LINK_DEBUG=false
```

With neither provider configured, the login page now shows a clear delivery
error instead of saying "Check your inbox." Set `MAGIC_LINK_DEBUG=true` only
for local debugging if you need the generated link in the UI/logs.

Recreate the app after changing email settings:

```bash
docker compose -f docker-compose.ec2.yml up -d --force-recreate app
```

## Security group

Allow inbound TCP **80** and **443** for the reverse proxy. Keep **3001**
closed publicly; Nginx/Caddy forwards to `127.0.0.1:3001`. Keep **5432**
closed publicly; Postgres is bound to `127.0.0.1:5432` only.

From a machine with AWS CLI credentials:

```bash
aws ec2 authorize-security-group-ingress --group-id <YOUR_SECURITY_GROUP_ID> \
  --protocol tcp --port 80 --cidr 0.0.0.0/0
aws ec2 authorize-security-group-ingress --group-id <YOUR_SECURITY_GROUP_ID> \
  --protocol tcp --port 443 --cidr 0.0.0.0/0
```

Do not add inbound rules for **3001** or **5432**.

Verify the public edge after DNS and TLS are ready:

```bash
curl -I http://taplink-demo.duckdns.org/
curl -I https://taplink-demo.duckdns.org/
curl -s -o /dev/null -w '%{http_code}\n' \
  'https://taplink-demo.duckdns.org/api/venue/live?scope=board'
# Expected: 401 (unauthenticated), proving the app is reachable through TLS.
```

For local debugging without exposing 3001, use an SSH tunnel:

```powershell
ssh -L 3001:127.0.0.1:3001 ec2-ubuntu
```

Then open <http://127.0.0.1:3001> locally.

## Default seed accounts

| Email | Password | Role |
| --- | --- | --- |
| `admin@taplink.test` | `TapLink-Test-2026!` | superadmin |
| `owner@cafelumen.test` | `TapLink-Test-2026!` | owner |


## Monitoring and backups

See [`deploy/monitoring.md`](./monitoring.md) for health checks, error webhooks,
rate limiting, offsite backups, and Certbot renewal checks.

### Nightly PostgreSQL backup

`scripts/backup-db.sh` writes a gzipped `pg_dump` plus SHA-256 checksum to
`backups/postgres/` and deletes dumps older than 14 days.

```bash
# Run once manually
./scripts/backup-db.sh

# Install the 02:15 cron job
crontab -e
15 2 * * * cd /home/ubuntu/taplink && ./scripts/backup-db.sh >> /var/log/taplink-backup.log 2>&1
```

Adjust `BACKUP_DIR`, `BACKUP_RETENTION_DAYS`, `POSTGRES_SERVICE` or
`POSTGRES_COMPOSE_FILE` in `.env` if your stack uses different values.

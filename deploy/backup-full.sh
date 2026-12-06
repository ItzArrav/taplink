#!/usr/bin/env bash
# Full TapLink backup: database, secrets/config, source, Nginx and TLS.
# Run as root (needed to read /etc/letsencrypt).
set -euo pipefail
umask 077

REPO_DIR="${REPO_DIR:-/home/ubuntu/taplink}"
BACKUP_DIR="${BACKUP_DIR:-/home/ubuntu/taplink-backups}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_ENV_FILE="${BACKUP_ENV_FILE:-/etc/taplink-backup.env}"

if [ -f "$BACKUP_ENV_FILE" ]; then
  # shellcheck disable=SC1090
  . "$BACKUP_ENV_FILE"
fi

if [ "$(id -u)" -ne 0 ]; then
  echo "taplink-backup must run as root" >&2
  exit 1
fi

STAMP="$(date +%Y%m%d-%H%M%S)"
STAGE="$BACKUP_DIR/full-$STAMP"
BUNDLE="$BACKUP_DIR/taplink-full-$STAMP.tar.gz"
mkdir -p "$STAGE/database" "$STAGE/config" "$STAGE/system" "$STAGE/app"
trap 'rm -rf "$STAGE"' EXIT

cd "$REPO_DIR"

echo "[$(date -Is)] database dump"
docker compose -f docker-compose.ec2.yml exec -T postgres \
  pg_dump -U taplink -d taplink --clean --if-exists \
  | gzip > "$STAGE/database/taplink.sql.gz"
gzip -t "$STAGE/database/taplink.sql.gz"

echo "[$(date -Is)] restore verification"
VERIFY_DB="taplink_restore_check_${STAMP//-/}"
docker exec taplink-postgres-1 dropdb -U taplink --if-exists "$VERIFY_DB" >/dev/null
docker exec taplink-postgres-1 createdb -U taplink "$VERIFY_DB"
gzip -dc "$STAGE/database/taplink.sql.gz" \
  | docker exec -i taplink-postgres-1 psql -U taplink -d "$VERIFY_DB" \
      -v ON_ERROR_STOP=1 >/dev/null
COUNTS="$(docker exec taplink-postgres-1 psql -U taplink -d "$VERIFY_DB" -Atc \
  "select 'cards='||count(*) from cards union all select 'users='||count(*) from users union all select 'venues='||count(*) from venues union all select 'orders='||count(*) from orders;" \
  | paste -sd ' ' -)"
docker exec taplink-postgres-1 dropdb -U taplink "$VERIFY_DB"
echo "[$(date -Is)] restore_counts=$COUNTS"

echo "[$(date -Is)] source and config"
tar -C "$REPO_DIR" \
  --exclude='./node_modules' --exclude='./.next' --exclude='./.cache' \
  --exclude='./.env' --exclude='./.env.*' --exclude='./*.log' \
  -cf - . | tar -C "$STAGE/app" -xf -
cp "$REPO_DIR/.env" "$STAGE/config/.env"
cp "$REPO_DIR/docker-compose.ec2.yml" "$STAGE/config/docker-compose.ec2.yml"
chmod 600 "$STAGE/config/.env"

echo "[$(date -Is)] host config"
if [ -f /etc/nginx/sites-available/taplink-demo.duckdns.org ]; then
  cp /etc/nginx/sites-available/taplink-demo.duckdns.org "$STAGE/system/nginx-site.conf"
fi
if [ -d /etc/letsencrypt ]; then
  cp -a /etc/letsencrypt "$STAGE/system/letsencrypt"
fi
certbot certificates > "$STAGE/system/certbot-certificates.txt" 2>&1 || true
docker compose -f docker-compose.ec2.yml ps > "$STAGE/system/docker-compose-ps.txt"
docker images --digests --format '{{.Repository}}:{{.Tag}} {{.Digest}} {{.ID}}' \
  > "$STAGE/system/docker-images.txt"

APP_IMAGE="$(docker inspect --format '{{.Image}}' taplink-app-1 2>/dev/null || echo unknown)"
cat > "$STAGE/MANIFEST.txt" <<MANIFEST
TapLink full backup
Created: $(date -Is)
Host: $(hostname)
App URL: ${NEXT_PUBLIC_APP_URL:-https://taplink-demo.duckdns.org}
Database: $COUNTS
Docker app image: $APP_IMAGE
Contains: database dump, .env, compose file, source code, Nginx site, Let's Encrypt certificates.
Security: contains secrets and TLS private keys. Store privately, never commit or push this archive.
MANIFEST

cat > "$STAGE/RESTORE.md" <<'RESTORE'
# TapLink restore checklist

1. Copy this bundle securely to the new server.
2. Extract it: tar -xzf taplink-full-YYYYMMDD-HHMMSS.tar.gz
3. Copy config: cp config/.env app/.env && cp config/docker-compose.ec2.yml app/docker-compose.ec2.yml
4. Build or pull the app: cd app && docker compose -f docker-compose.ec2.yml up -d --build
5. Restore database:
   gzip -dc ../database/taplink.sql.gz | docker exec -i taplink-postgres-1 psql -U taplink -d taplink
6. Point DuckDNS at the new server.
7. Install Nginx/TLS configs from system/ and run certbot.
8. Verify:
   curl -I https://taplink-demo.duckdns.org/
   curl -s -o /dev/null -w '%{http_code}\n' 'https://taplink-demo.duckdns.org/api/health'
RESTORE

echo "[$(date -Is)] archive"
tar -czf "$BUNDLE" -C "$STAGE" .
chmod 600 "$BUNDLE"
(
  cd "$BACKUP_DIR"
  sha256sum "$(basename "$BUNDLE")" > "$(basename "$BUNDLE").sha256"
)
chmod 600 "$BUNDLE.sha256"
chown ubuntu:ubuntu "$BUNDLE" "$BUNDLE.sha256"

if [ -n "${RCLONE_REMOTE:-}" ]; then
  if ! command -v rclone >/dev/null 2>&1; then
    echo "RCLONE_REMOTE is set but rclone is not installed" >&2
    exit 1
  fi
  echo "[$(date -Is)] offsite upload -> $RCLONE_REMOTE/taplink"
  rclone copy "$BUNDLE" "$RCLONE_REMOTE/taplink/"
  rclone copy "$BUNDLE.sha256" "$RCLONE_REMOTE/taplink/"
  echo "[$(date -Is)] offsite upload complete"
else
  echo "[$(date -Is)] offsite=not-configured (set RCLONE_REMOTE in /etc/taplink-backup.env)"
fi

find "$BACKUP_DIR" -maxdepth 1 -type f \( \
  -name 'taplink-full-*.tar.gz' -o -name 'taplink-full-*.tar.gz.sha256' \
\) -mtime +"$RETENTION_DAYS" -delete

echo "[$(date -Is)] backup=$BUNDLE"
echo "[$(date -Is)] checksum=$(cat "$BUNDLE.sha256")"

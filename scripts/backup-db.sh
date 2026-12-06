#!/usr/bin/env bash
#
# Nightly PostgreSQL backup for the self-hosted TapLink stack.
#
# Usage:
#   ./scripts/backup-db.sh
#
# Cron (runs at 02:15 every night):
#   15 2 * * * cd /home/ubuntu/taplink && ./scripts/backup-db.sh >> /var/log/taplink-backup.log 2>&1
#
# Restore:
#   gunzip -c backups/postgres/taplink-YYYYMMDD-HHMMSS.sql.gz \
#     | docker compose -f docker-compose.ec2.yml exec -T postgres \
#         psql -U taplink -d taplink
#
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

COMPOSE_FILE="${POSTGRES_COMPOSE_FILE:-docker-compose.ec2.yml}"
SERVICE="${POSTGRES_SERVICE:-postgres}"
BACKUP_DIR="${BACKUP_DIR:-$REPO_DIR/backups/postgres}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/taplink-$STAMP.sql.gz"
TMP="$FILE.tmp"

if ! command -v docker >/dev/null 2>&1; then
  echo "[backup] docker is not installed or not on PATH" >&2
  exit 1
fi

if [[ ! -f "$COMPOSE_FILE" ]]; then
  echo "[backup] compose file not found: $COMPOSE_FILE" >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

cleanup() {
  rm -f "$TMP"
}
trap cleanup EXIT

echo "[backup] starting $STAMP from $COMPOSE_FILE service=$SERVICE"

# Credentials stay inside the Postgres container environment, so the script
# never has to parse DATABASE_URL or echo a password.
if ! docker compose -f "$COMPOSE_FILE" exec -T "$SERVICE" sh -c \
  'pg_dump --no-owner --no-privileges --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  | gzip -9 > "$TMP"; then
  echo "[backup] pg_dump failed" >&2
  exit 1
fi

if [[ ! -s "$TMP" ]]; then
  echo "[backup] dump is empty; keeping no file" >&2
  exit 1
fi

gzip -t "$TMP"
mv "$TMP" "$FILE"
sha256sum "$FILE" > "$FILE.sha256"

SIZE="$(du -h "$FILE" | cut -f1)"
echo "[backup] wrote $FILE ($SIZE)"

# Remove old compressed dumps and their checksums.
find "$BACKUP_DIR" -type f \( -name 'taplink-*.sql.gz' -o -name 'taplink-*.sql.gz.sha256' \) \
  -mtime +"$RETENTION_DAYS" -print -delete

echo "[backup] done; retention=${RETENTION_DAYS}d dir=$BACKUP_DIR"

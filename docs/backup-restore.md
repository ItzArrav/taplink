# Database backup and restore drill

Backups run weekly from `.github/workflows/backup-db.yml` (Sunday 02:17 UTC)
and can be triggered manually with **workflow_dispatch**.

## What gets stored

- Source: `DATABASE_URL_UNPOOLED` (Neon direct connection, not the pooler).
- Dump: `pg_dump --format=custom --no-owner --no-acl` from `postgres:17-alpine`.
- Encryption: GPG symmetric AES256 with `BACKUP_GPG_PASSPHRASE`.
- Destination: `s3://$R2_BUCKET/backups/taplink-YYYY-MM-DD.dump.gpg` on
  Cloudflare R2.
- Retention: 90 days; older dated files are removed by the workflow.

All credentials live in GitHub Actions Secrets:

| Secret | Purpose |
|---|---|
| `DATABASE_URL_UNPOOLED` | Neon direct URL |
| `BACKUP_GPG_PASSPHRASE` | Long random passphrase for dump encryption |
| `R2_ENDPOINT` | `https://<account-id>.r2.cloudflarestorage.com` |
| `R2_BUCKET` | Backup bucket name |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 S3 API token |

## Monthly restore drill

1. Download the newest backup from R2:
   `aws --endpoint-url "$R2_ENDPOINT" s3 cp s3://$R2_BUCKET/backups/<file>.gpg .`
2. Decrypt to a temporary file:
   `gpg --batch --yes --decrypt --passphrase "$BACKUP_GPG_PASSPHRASE" -o taplink.dump <file>.gpg`
3. Create a throwaway database (Neon branch or local Postgres 17) and restore:
   `pg_restore --no-owner --no-acl --dbname "$RESTORE_DATABASE_URL" taplink.dump`
4. Point a local checkout at the restore DB (`DATABASE_URL`) and verify:
   - `select count(*) from users; select count(*) from orders; select count(*) from cards;`
   - sign in with a demo owner, open `/venue`, `/order/<token>` and `/api/health`.
5. Record the drill date, backup filename, row counts and result in the ops log.
6. Delete the decrypted dump and the temporary database after the drill.

Never commit a dump, passphrase or R2 key to git.

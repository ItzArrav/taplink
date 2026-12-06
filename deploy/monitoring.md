# Monitoring and offsite backup

## Uptime monitoring

Create an HTTP monitor in UptimeRobot (or any external monitor):

- URL: `https://taplink-demo.duckdns.org/api/health`
- Method: `GET`
- Expected status: `200`
- Expected body contains: `"ok":true`
- Interval: 1–5 minutes
- Alert contact: your email

The endpoint checks the app and the PostgreSQL connection. It returns `503`
when the database is unavailable.

Do not use `/` for monitoring: the HTML page is static and can stay up even
when PostgreSQL is down.

## Error monitoring

The app supports Discord or Slack incoming webhooks.

1. Create a private Discord/Slack channel for alerts.
2. Create an incoming webhook.
3. Add to `.env`:

```dotenv
ERROR_WEBHOOK_URL=https://discord.com/api/webhooks/...
```

4. Recreate the app:

```bash
docker compose -f docker-compose.ec2.yml up -d --force-recreate app
```

Server request errors are also written to `docker logs taplink-app-1`.

## Rate limiting

Redirect rate limiting uses Upstash when configured. Without Upstash it falls
back to the `rate_limit_buckets` table in PostgreSQL: 90 requests per minute
per IP. Both backends fail open so a limiter outage does not take cards offline.

## Offsite backups

The full backup script is installed at `/usr/local/bin/taplink-backup` and runs
daily at 02:15 via `/etc/cron.d/taplink-backup`.

Configure an rclone remote:

```bash
sudo rclone config
```

Then set the remote in `/etc/taplink-backup.env`:

```dotenv
RCLONE_REMOTE=b2:taplink-backups
RETENTION_DAYS=14
```

Run once to verify:

```bash
sudo /usr/local/bin/taplink-backup
tail -n 40 /var/log/taplink-backup.log
```

Backups contain `.env`, database data, and TLS private keys. Use a private
bucket and encryption at rest. Never upload the archive to a public location.

## Certbot

The certificate renews through `certbot.timer`. Email contact is configured,
and renewal can be checked with:

```bash
sudo certbot renew --dry-run --no-random-sleep-on-renew
sudo certbot certificates
```

## Session idle timeout

Sessions are signed out after `SESSION_IDLE_DAYS` without activity (default
`7`). Users can review and revoke devices at `/account/security`.

## Guest-session cleanup

Set `CRON_SECRET` in `.env` and call the cleanup endpoint from cron:

```bash
curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" \
  https://taplink-demo.duckdns.org/api/cron/guest-session-cleanup
```

It closes stale open table sessions that have no bill and no active orders.

## Audit and security checks

Staff actions and logins are recorded in `audit_logs`; owners/managers with the
`team` permission can review them at `/venue/activity`.

Run the local regression checks before deploying:

```bash
npm run security:check
```

This runs typecheck, lint, the staff permission matrix tests, dependency audit,
and Prisma migration status.

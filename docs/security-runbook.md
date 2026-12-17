# Security operations runbook

## Environment variables to set before deploying

| Variable | Required | Notes |
|---|---|---|
| `TOTP_ENCRYPTION_KEY` | **Yes** (superadmin login fails closed without it) | 32 random bytes, base64. Signs pending-2FA cookies and keys admin email code hashes. |
| `SUPERADMIN_OTP_EMAIL` | Recommended | Inbox that receives superadmin sign-in codes. Defaults to `taplinkqr@gmail.com`. |
| `CRON_SECRET` | **Yes for cron routes** | Long random string. GitHub Actions sends `Authorization: Bearer $CRON_SECRET`. |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Optional | Enables background PWA push. Without them the tracker falls back to foreground alerts. |
| `VAPID_SUBJECT` | Optional | `mailto:...` contact for push services. |
| `EMAIL_PROVIDER` + SMTP/Resend | **Yes** | Set `EMAIL_PROVIDER=smtp` or `resend`; otherwise `/login` hides magic links, superadmin email codes cannot send, and renewal reminders skip. |
| `RAZORPAY_*` | Optional (payments) | Reconciliation returns `skipped: razorpay_not_configured` until set. Recreate plan IDs for the ₹59 Starter price. |
| `ERROR_WEBHOOK_URL` | Recommended | Alerts for reconciliation mismatches, deletions and ops events. |
| `UPSTASH_*`, `BLOCKED_DOMAINS`, `GOOGLE_SAFE_BROWSING_API_KEY` | Recommended | Rate limits, link safety. |
| `ADMIN_ALLOWED_IPS` | Optional | Leave unset unless admins have a static IP/VPN. |

Generate keys:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # TOTP_ENCRYPTION_KEY
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))" # CRON_SECRET
npx web-push generate-vapid-keys                                              # VAPID keys
```

## Superadmin email verification

- Every `role = superadmin` sign-in (password or magic link) stops at
  `/login/2fa` behind a signed, HttpOnly, 10-minute pending cookie. No session
  exists until the emailed 6-digit code is verified.
- A fresh 6-digit code is generated for each sign-in, stored only as an HMAC
  hash in `admin_email_otps` (10-minute expiry, single use, 5 attempts) and
  emailed through SMTP/Resend to `SUPERADMIN_OTP_EMAIL` (default
  `taplinkqr@gmail.com`). `Resend` issues a new code and retires older ones;
  resends are limited to one per 45 seconds.
- `/account/security` shows where sign-in codes are sent for superadmins.
- Verification attempts are rate-limited (`5 / 5 min / user+IP`) and audited in
  `audit_logs` (`auth.2fa_code_resent`, `auth.2fa_success`,
  `auth.2fa_failed`).

### QA superadmin access

Email sign-in codes always go to the single configured superadmin inbox, so QA
needs access to that inbox or a screen-share with whoever holds it. Do **not**
add an environment bypass or a fixed code. For isolated QA environments, set
`SUPERADMIN_OTP_EMAIL` to a QA inbox and configure SMTP for that deployment.

`admin@taplink.test` is a demo superadmin; after deployment `/admin` requires
the emailed code sent to `SUPERADMIN_OTP_EMAIL`.

## Nonce CSP (staged)

- `src/middleware.ts` sets a per-request script nonce and a
  `Content-Security-Policy-Report-Only` header only on dynamic app routes:
  `/dashboard`, `/venue`, `/admin`, `/login`, `/account`, `/reseller`.
- Static marketing routes (`/`, `/pricing`, `/demo`, `/privacy`, `/terms`,
  `/refunds`, `/abuse`) keep the existing enforced static CSP and stay static
  (`○`) on the CDN.
- Next.js applies the nonce to its own scripts (verified: 25/25 script tags on
  `/login` carry the nonce). `style-src` still allows `'unsafe-inline'`.
- After reviewing reports and confirming no script violations, promote the
  report-only policy to enforced (or merge its script-src into
  `next.config.ts` with the same nonce scoping). Do not enable it globally over
  static pages without accepting dynamic SSR.

## Account deletion policy

- Owner/reseller accounts can self-delete from `/account/security` with password
  re-auth and typing `DELETE`.
- Active paid Razorpay subscriptions must cancel successfully first; if Razorpay
  is not configured or cancellation fails, deletion is blocked and support must
  cancel the subscription.
- Venues are closed (`acceptingOrders = false`), staff deactivated, open guest
  sessions closed, and all cards owned by or resold by the account are set to
  `status = "disabled"` with `ownerId = null` — never returned to the claimable
  pool.
- The user row is anonymised (`deleted+<id>@taplink.invalid`, password and TOTP
  cleared, `deletedAt` set), sessions deleted and magic links invalidated.
  Orders, bills and `BillingEvent` rows are retained for financial/tax audit.
- Superadmins and staff cannot self-delete here.

## Cron jobs

`/api/cron/guest-session-cleanup`, `/api/cron/renewal-reminders` and
`/api/cron/reconcile-payments` require `Authorization: Bearer $CRON_SECRET`.
`.github/workflows/scheduled-tasks.yml` calls them daily; set
`TAPLINK_APP_URL` and `CRON_SECRET` in GitHub Actions Secrets.

- Renewal reminders: 30/7/1 days before `cards.renews_at` plus overdue buckets
  at 1/3/7 days. Skips cleanly when email delivery is not configured. Duplicate
  sends are blocked by the unique `(card_id, kind, cycle_key)` reminder row.
- Payment reconciliation: compares captured Razorpay payments and subscription
  status/period with Postgres, upserts mismatch rows, advances an idempotent
  cursor and alerts via `ERROR_WEBHOOK_URL`. Returns
  `{ ok: true, skipped: "razorpay_not_configured" }` until keys exist.

## Backups

See `docs/backup-restore.md`. GitHub Actions secrets required:
`DATABASE_URL_UNPOOLED`, `BACKUP_GPG_PASSPHRASE`, `R2_ENDPOINT`, `R2_BUCKET`,
`R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`.

## Secret rotation checklist (manual)

- [ ] Old Gmail app password (if still used anywhere) — revoke and replace.
- [ ] Razorpay key id/secret and webhook secret — roll in Razorpay dashboard,
      update Netlify env, redeploy.
- [ ] Neon MCP key — rotate in Neon account settings.
- [ ] Netlify personal access token used for CLI deploys — revoke after the
      single deploy; tokens expire after 7 days.
- [ ] SMTP/Resend API key — rotate at provider, update Netlify env.
- [ ] `TOTP_ENCRYPTION_KEY` — rotating it invalidates existing TOTP secrets
      (they must be re-enrolled); generate a new pending-2FA key at the same
      time.
- [ ] VAPID key pair — rotating invalidates existing push subscriptions (they
      re-subscribe on the next visit).
- [ ] `CRON_SECRET`, `ERROR_WEBHOOK_URL` — rotate and update GitHub Actions
      secrets.

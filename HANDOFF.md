# TapLink — AI agent handoff

_Last updated: 17 Dec 2026. Keep this file current whenever state changes._

## 1. What this is

TapLink is a multi-tenant SaaS for NFC + QR cards aimed at cafes, restaurants and local businesses:

- **Cards / links** — permanent `/c/<code>` short links that redirect (302, no-store) to a destination (Google review, WhatsApp, Instagram, menu, custom URL). Owners manage cards on `/dashboard`.
- **Restaurant / table service** — table QR menus (`/t/<code>`), guest ordering + UPI payment flow, venue order board (`/venue`), kitchen display (`/venue/kitchen`), menu manager (`/venue/menu`), bills/receipts, staff roles + PIN login.
- **Billing** — Razorpay subscriptions (Starter ₹59/mo or ₹599/yr; Restaurant ₹299/mo or ₹2,499/yr; Business ₹999/mo or ₹8,999/yr), hardware shop, card renewals, reseller portal, enterprise contact.
- **Marketing** — landing page, `/pricing`, `/demo` playground, legal pages.

**Stack:** Next.js 15.5.29 (App Router) · Prisma 6.12 · PostgreSQL (Neon) · Tailwind CSS v4 · Netlify (manual deploys, no Git integration) · Nodemailer for SMTP.

**Live site:** https://taplink-live.netlify.app  
**GitHub:** https://github.com/ItzArrav/taplink (branch `main`)  
**Netlify site id:** `50830669-80a2-42c2-9262-630a456ff74c` (team `redmi2015`, account id `6b1ffc4bcf3e3ccbd2deac11`)  
**Neon project:** `square-scene-12692853` (project `my-first-project`), branch `production` (`br-flat-block-avkcwzz6`), database `neondb`.

## 2. Critical working rules (from the user)

- **Do NOT change the UI colour palette.** It was deliberately frozen: cream `#f2efe8`, paper `#fffdf8`, ink `#1a231d`, forest `#24563f`, forest-deep `#16382b`, brass/lime `#e6cd92`/`#c9a45c`, coral `#cf4d2b`. All tokens live in `src/app/globals.css` `@theme`. Improve layout/copy/craft only unless explicitly told otherwise.
- **No "AI slop" decoration.** The user has specifically asked to remove: decorative brass table-number "12" plaques on marketing sections, the rubber-stamp "LIVE DESTINATION" / "Waiting to be claimed" badge on the card visual, and the "Zomato, Swiggy and ONDC orders" plan bullet. Do not reintroduce similar badges/stamps/plaques on marketing UI. Table markers remain only inside real product screens (venue board, kitchen, guest menu, order slip).
- **No Netlify deploy unless asked.** The user will say when to update the live site. Site is manual-deploy only; never set up Git auto-deploy, and avoid extra draft deploys.
- **Do not use the GitHub browser login** (user avoids it). Git credential helper works for push; GitHub CLI (`gh`) is not installed.
- **Test locally before deploying**; user wants the ability to revert.
- Do not mention internal tool/skill names (e.g. design skills) in commit messages, docs, code comments, or replies.
- Copy rules: spell it **cafe / cafes / Cafe** (no accent), avoid em dashes in body copy (1–2 max per page), keep headings noun-based, buttons verb + object.

## 3. What has been done (recent history, newest first)

### 17 Dec 2026
- **SMTP live (Gmail):** `EMAIL_PROVIDER=smtp`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_SECURE=true`, `SMTP_USER=taplinkqr@gmail.com`, `SMTP_PASSWORD` (16-char Gmail app password, spaces removed), `EMAIL_FROM=TapLink <taplinkqr@gmail.com>` set in Netlify env and local `.env.local`. Verified live: magic link request from `/login` returns “Check your inbox.” and sends real email. `/login` now shows the magic-link form instead of the password-only note.
- **Superadmin security switched from TOTP to emailed codes:**
  - Every superadmin sign-in (password, magic link, and Google once enabled) stops at `/login/2fa` with a signed HttpOnly 10-minute pending cookie (`taplink_2fa`).
  - A 6-digit code is generated, stored only as HMAC hash in new `admin_email_otps` table (migration `20261217000000_admin_email_otp`, applied to Neon production), emailed via SMTP to `SUPERADMIN_OTP_EMAIL` (default `taplinkqr@gmail.com`; env set in Netlify).
  - Page copy: “Check your email” + code input + “Send a new code” (45s throttle). 10-minute expiry, single use, 5 attempts. No TOTP QR, no recovery codes, no authenticator copy.
  - `src/lib/admin-otp.ts` holds generation/hash/issue; `src/app/login/2fa/{page,two-factor-form,actions}.tsx|ts` rewritten; `src/app/login/actions.ts` and `src/app/auth/callback/route.ts` updated; `src/app/account/security/page.tsx` now shows a “Sign-in verification — Email code” info card (old `two-factor-security.tsx` removed). Old TOTP lib + tests remain in repo unused for login (`src/lib/totp.ts`, `scripts/qa.test.ts`).
  - Locally verified end-to-end (password login → code email sent → wrong code rejected + attempts increment → correct code creates session and redirects `/admin`; magic link flow also lands on `/login/2fa`). Draft-deployed and verified live.
- **Google sign-in implemented but NOT active yet:**
  - Routes: `src/app/auth/google/start/route.ts` (state + nonce + PKCE cookies) and `src/app/auth/google/callback/route.ts` (code exchange, ID token RS256 verification against Google JWKS, issuer/audience/expiry/nonce/`email_verified` checks, links/creates user by verified email, superadmin → email OTP step, deleted accounts rejected).
  - Helpers in `src/lib/google-auth.ts`. `Continue with Google` button added to `LoginForm` (`src/components/auth/login-form.tsx`) on `/login`, `/admin/login`, `/claim/[code]` — **hidden until `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` are set**.
  - Needs Google Cloud OAuth Web client with redirect URIs `https://taplink-live.netlify.app/auth/google/callback` and `http://localhost:3101/auth/google/callback`, then set env in Netlify + `.env.local` and redeploy.
- **Design cleanup:** removed status stamp from `src/components/tap-card.tsx` and its props; removed decorative table-number plaques from landing CTA/analytics/demo header. Deployed live.
- **Earlier design work (still live):** full visual refresh with frozen palette, typography, hero (dark bottle-green panel with QR card + Google Review + “412 scans” tile), live demo section (`src/components/live-service-demo.tsx`, 4 auto-advancing steps Tap → Order → Kitchen → Ready with Pause/Play and step buttons, reduced-motion resting on final state), all-open FAQ, pricing menu-board (exact prices, no count-up), quieter dashboard/venue/kitchen/guest-menu/tracker, hero entrance + hover/press motion layer. Copy: cafe spelling, removed aggregator plan bullet, plain labels instead of example URLs. Header nav only shows at `lg+`; mobile ghost “Sign in” hidden below `lg`.

### Earlier (14–15 Dec 2026)
- QA fixes (static `/pricing`, header/mobile nav at 390/768/1440, 40px controls, guest session reuse/prefetch off, lime “Choose a plan” modal trigger, `isPlanTier("restaurant")`, IST timestamps, kitchen timer, UPI QR loading/error states).
- Security P0/P1: account deletion (soft delete/anonymise, cards disabled, Razorpay cancel gated, reseller fix), scoped nonce CSP Report-Only, cron gates (`/api/cron/reconcile-payments`, `/api/cron/renewal-reminders`), PWA push (VAPID), weekly encrypted backup workflow + docs, rate limits, audit logs.
- Production Neon migrations applied (19 migrations, latest `20261217000000_admin_email_otp`).
- Test data in production: 2 demo orders; test owner `tester@taplink.test` / `tester1111`.

## 4. What is left / pending

1. **Activate Google sign-in** — blocked on user providing Google Cloud OAuth **Client ID + Client secret** (see above). Once provided: add `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` to `.env.local` and Netlify env, rebuild/redeploy, test `/login` shows “Continue with Google”, test new + existing user + superadmin path.
2. **Operational email** — currently Gmail SMTP on a new account (`taplinkqr@gmail.com`), fine for launch but ~500 recipients/day and weaker deliverability for bulk; move to a verified custom domain + Resend (or Workspace) when domain ready. The Gmail app password was shared in chat — consider rotating it later (update `.env.local` + Netlify + redeploy). SPF/DKIM/DMARC not applicable to Gmail account; for a custom domain configure at DNS.
3. **GitHub Actions secrets/cron** — `scheduled-tasks.yml` needs repo secrets `TAPLINK_APP_URL=https://taplink-live.netlify.app` and `CRON_SECRET` (get from Netlify env); `.github/workflows/backup-db.yml` still fails when R2 secrets are absent (needs R2_* secrets or a guard to skip when missing). `gh` CLI is unavailable; use GitHub API if credentials allow, or ask user.
4. **Security ops cleanup** — old plaintext TOTP file `C:\Users\arrav\AppData\Local\Temp\opencode\taplink-admin-2fa.txt` still exists (obsolete now that superadmin login uses email codes); Netlify PAT `taplink-deploy` revocation was pending earlier; temp files `netlify-token.txt` (active token for team `redmi2015`), `totp-test-key.txt`, `venue-*.png`, `pricing-*.png` exist in the temp folder. Do not commit secrets. `.env.local` is gitignored.
5. **Pending payments/tax (do not build UPI until GST ready)** — Razorpay keys and plan IDs pending; Starter ₹59 plan must be recreated in Razorpay; GST config/slabs pending. Keys needed: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, plan IDs (`RAZORPAY_PLAN_STARTER` etc. — check `src/lib/billing` and `.env.example` if present).
6. **Untested paths to verify when relevant:** Razorpay reconciliation only skip-path tested; real renewal-reminder email via cron not yet exercised live; real VAPID browser push delivery not tested; Google OAuth not yet exercised with real credentials.
7. **Feature backlog (explicitly deferred):** reseller billing/commission, menu modifiers/GST tax slabs/split bills, loyalty, admin MRR/churn dashboards, onboarding CSV import. Client said a major MVP change would be sent; check with user before large changes.

## 5. Local development

- **Workspace:** `C:\Users\arrav\OneDrive\Desktop\opencode\taplink-git`  
  Parent folder also contains client plan report: `C:\Users\arrav\OneDrive\Desktop\opencode\taplink-client-plan-report.md`.
- **`.env.local`** (ignored by git): currently has Neon production `DATABASE_URL` / `DATABASE_URL_UNPOOLED`, `NEON_BRANCH=production`, `NEON_BRANCH_ID`, `NEON_FUNCTION_HOST_SUFFIX`, `TOTP_ENCRYPTION_KEY`, `CRON_SECRET`, and the Gmail SMTP vars. It is read automatically by Next.
- **Local DB:** Docker container `taplink-git-postgres-1` (Postgres 18 on `127.0.0.1:5432`, user/pass `taplink`/`taplink`, db `taplink`) — check `docker ps`; Docker Desktop must be running. A Linux `node_modules` volume `taplink_linux_node_modules` is used for Netlify builds.
- **Run locally (do NOT touch prod DB):**
  ```powershell
  cd "C:\Users\arrav\OneDrive\Desktop\opencode\taplink-git"
  npm run build   # with NEXT_PUBLIC_APP_URL=http://127.0.0.1:3101, NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true
  $local="postgresql://taplink:taplink@127.0.0.1:5432/taplink?schema=public"
  $env:DATABASE_URL=$local; $env:DATABASE_URL_UNPOOLED=$local
  $env:NEXT_PUBLIC_APP_URL="http://127.0.0.1:3101"; $env:NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN="true"
  npx next start -p 3101
  ```
  `.env.local` supplies SMTP etc. Do not set `EMAIL_PROVIDER=log` when testing email. Local server is stopped unless you start it. To test superadmin OTP locally without inbox access: trigger login, then in the local DB replace the newest `admin_email_otps.code_hash` with the hash for a known code (HMAC-SHA256 with key `sha256("taplink-admin-email-otp:" + TOTP_ENCRYPTION_KEY)`, message `${userId}:${code}`).
- **Checks:** `npm run typecheck`, `npm run lint`, `npm run build`, `npm run test:security` (11), `npm run test:authz` (7), `npm run test:billing` (5).
- **Playwright:** `playwright-core` is installed; use Chrome at `C:\Program Files\Google\Chrome\Application\chrome.exe`.

### Test accounts (do not assume they exist in production unless noted)
- Superadmin: `admin@taplink.test` / `TapLink-Test-2026!` — login now requires emailed code to `taplinkqr@gmail.com` (production + local; local code hash can be overridden in DB for automated tests).
- Owner demo (local seed): `owner@cafelumen.test` / `TapLink-Test-2026!`.
- Production test owner: `tester@taplink.test` / `tester1111`.
- Reseller: `reseller@taplink.test`.
- Demo venue on local: tables `grand01` etc.; production venue was "The Grand Hotel" / Cafe Lumen demo workspace.

## 6. Database workflow

- Schema: `prisma/schema.prisma`; migrations in `prisma/migrations/` (19 applied; latest `20261217000000_admin_email_otp`).
- Local: run `npx prisma migrate deploy` with local `DATABASE_URL` override, `npx prisma generate`.
- Production Neon: host cannot reliably open direct Postgres connections; use Neon MCP tools (`run_sql` / `run_sql_transaction` on project `square-scene-12692853`, branch `br-flat-block-avkcwzz6`) or Neon SQL editor. Insert a matching row in `_prisma_migrations` when applying a migration manually (id is varchar; checksum = sha256 of migration.sql).
- Tables added recently: `admin_email_otps` (id, user_id, code_hash, expires_at, consumed_at, attempts, created_at).

## 7. Deploying to Netlify (manual Linux build)

Production uses a prebuilt `.netlify` output built inside a Linux Node 22 container (Windows-built Next bundles have backslash paths and break on Netlify).

1. **Netlify token:** `C:\Users\arrav\AppData\Local\Temp\opencode\netlify-token.txt` (team `redmi2015`; do not commit/print). Test with `https://api.netlify.com/api/v1/user`.
2. **Env vars:** update via Netlify API `POST/PUT https://api.netlify.com/api/v1/accounts/6b1ffc4bcf3e3ccbd2deac11/env?site_id=50830669-80a2-42c2-9262-630a456ff74c` (Bearer token). `netlify env:set` CLI failed in this environment — use the API. Existing keys: `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true`, `TOTP_ENCRYPTION_KEY`, `CRON_SECRET`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `EMAIL_PROVIDER=smtp`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`, `SMS_PROVIDER=log`, `SUPERADMIN_OTP_EMAIL=taplinkqr@gmail.com`. `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` still to add.
3. **Build (Docker Desktop must be running):**
   ```powershell
   docker run --rm --name taplink-build `
     -v "C:\Users\arrav\OneDrive\Desktop\opencode\taplink-git:/app" `
     -v taplink_linux_node_modules:/app/node_modules -w /app `
     -e NEXT_PUBLIC_APP_URL="https://taplink-live.netlify.app" `
     -e NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN="true" -e NEXT_TELEMETRY_DISABLED=1 `
     node:22-bookworm bash -lc "npx --yes netlify-cli@27.23.1 build --offline"
   ```
   First-time / after dependency changes run `npm ci --no-audit --no-fund && ...` inside the same container (use a named volume for `/app/node_modules` so Windows `node_modules` is not clobbered).
4. **Post-build fixes (on host):**
   - In `.netlify/functions/manifest.json`: set each `mainFile` to `/app/.netlify/functions-internal/___netlify-server-handler/___netlify-server-handler.mjs` and `path` to `/app/.netlify/functions/___netlify-server-handler.zip` (container deploy uses `/app` paths).
   - In `.netlify/functions-internal/___netlify-server-handler/___netlify-server-handler.json`: set `config.includedFilesBasePath` to `/app/.netlify/functions-internal/___netlify-server-handler`.
   - **Delete `.netlify/functions-internal/___netlify-server-handler/.env.local`** if present — Next standalone tracing copies the repo's local `.env.local` (secrets) into the function bundle; Netlify env provides runtime values.
5. **Deploy from inside the container** (host Node fetch to `api.netlify.com` times out; container needs explicit DNS):
   ```powershell
   $env:NETLIFY_AUTH_TOKEN = (Get-Content "$env:LOCALAPPDATA\Temp\opencode\netlify-token.txt" -Raw).Trim()
   docker run --rm --name taplink-deploy --dns 8.8.8.8 -e NETLIFY_AUTH_TOKEN `
     -v "C:\Users\arrav\OneDrive\Desktop\opencode\taplink-git:/app" `
     -v taplink_linux_node_modules:/app/node_modules -w /app `
     node:22-bookworm bash -lc "npx --yes netlify-cli@27.23.1 deploy --no-build --dir=.netlify/static --site 50830669-80a2-42c2-9262-630a456ff74c --message 'YOUR MESSAGE'"
   ```
   This prints a draft URL + deploy id. Verify the draft URL first.
6. **Promote draft to production** (via host curl):
   ```powershell
   $tok = (Get-Content "$env:LOCALAPPDATA\Temp\opencode\netlify-token.txt" -Raw).Trim()
   curl.exe -s -X POST -H "Authorization: Bearer $tok" `
     "https://api.netlify.com/api/v1/sites/50830669-80a2-42c2-9262-630a456ff74c/deploys/<DEPLOY_ID>/restore"
   ```
   Then check live pages return 200 and verify the relevant change. Current live deploy: `6b238f500098773dc107f834` (status stamp removed), built from `main` `7a15573`.

## 8. Key files

- `src/app/page.tsx` — landing page (hero, destinations, how it works, analytics, live demo section, pricing, FAQ, CTA).
- `src/components/live-service-demo.tsx` — animated Tap → Order → Kitchen → Ready demo.
- `src/components/pricing-section.tsx`, `src/lib/billing/plans.ts` — pricing copy and plan definitions (prices in INR; no aggregator bullet).
- `src/app/globals.css` — design tokens (frozen palette), ticket/stamp styles, motion utilities.
- `src/components/tap-card.tsx` — paper card visual (no status stamp now).
- `src/components/site-header.tsx`, `site-header`/`site-footer` use `.nav-link` / `.link-draw`.
- `src/lib/email.ts` — SMTP/Resend delivery for magic links + admin OTP email (`sendMagicLinkEmail`, `sendAdminOtpEmail`); reads `SMTP_*` first, then `RESEND_API_KEY`.
- `src/lib/notifications/index.ts` — notification emails (renewals etc.) honoring `EMAIL_PROVIDER`; exports `isEmailDeliveryConfigured()`.
- `src/lib/admin-otp.ts` — superadmin email OTP generation/hash/issue, `getSuperadminOtpEmail()`.
- `src/lib/google-auth.ts` — Google OAuth URL, PKCE/state helpers, code exchange, ID token (RS256/JWKS) verification.
- `src/app/auth/google/{start,callback}/route.ts` — Google OAuth routes.
- `src/app/login/2fa/{page.tsx,two-factor-form.tsx,actions.ts}` — superadmin email code page and actions.
- `src/app/login/actions.ts` — magic link + password login (superadmin sends OTP, redirects `/login/2fa?sent=1`).
- `src/app/auth/callback/route.ts` — magic link callback (superadmin sends OTP).
- `src/lib/auth.ts` — DB sessions (`taplink_session` cookie, `Session` table), `createSession`, password hashing, magic links.
- `src/lib/two-factor.ts` — signed pending-2FA cookie (`taplink_2fa`), uses `TOTP_ENCRYPTION_KEY` as signing key.
- `src/lib/totp.ts` — legacy TOTP/recovery helpers (kept for tests; no longer used in login UI/flow).
- `src/app/account/security/page.tsx` + `actions.ts` — session security, account deletion; superadmin info card.
- `prisma/schema.prisma`, `prisma/migrations/` — DB schema/migrations.
- `docs/security-runbook.md` — env list, superadmin email verification, CSP, deletion runbook (partially updated for email OTP).
- `scripts/security.test.ts`, `scripts/authz.test.ts`, `scripts/billing-demo.test.ts`, `scripts/qa.test.ts` — test suites.
- `.netlify/static`, `.netlify/functions-internal`, `.netlify/functions/manifest.json` — prebuilt deploy output (ignored/generated; paths patched to `/app` for the last container deploy).

## 9. Gotchas

- **Never commit secrets.** `.env.local` is gitignored; temp tokens/keys live in `C:\Users\arrav\AppData\Local\Temp\opencode\`. Do not print the Netlify token, SMTP password, DB URLs or TOTP key in chat/output.
- `NEXT_PUBLIC_*` env vars are baked at build time — rebuild for production if changed.
- Static routes (`/`, `/pricing`, `/demo`, `/privacy`, `/terms`, `/refunds`, `/abuse`) are prerendered; dynamic routes are Netlify functions.
- The superadmin old TOTP columns (`totpSecret`, `totpEnabledAt`, `totpRecoveryCodes`) still exist on `users` and are cleared on account deletion; they are no longer consulted for login. `TOTP_ENCRYPTION_KEY` is still **required** — it signs pending-2FA cookies and keys admin email OTP hashes.
- When testing superadmin login on production/draft, a real code email is sent to `taplinkqr@gmail.com`; codes are tied to that pending cookie/browser and expire in 10 min.
- In the landing hero, `TapCardVisual` no longer accepts `status`/`showStatus`/`statusLabel` props (TypeScript will fail if reintroduced).
- `next build` on Windows overwrites `.next` (fine for local `next start`); `.netlify` is only produced by the container build.
- The current environment has flaky external DNS from Node on the host: Netlify CLI on host fails at blob upload (10s connect timeout) — use the container deploy with `--dns 8.8.8.8`. Neon direct TCP is unreachable from this machine; use Neon MCP/SQL API. Docker Desktop must be running for the local Postgres container and for Linux builds.

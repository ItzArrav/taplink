# TapLink

Dynamic NFC + QR cards for cafés, restaurants, and other offline businesses. A guest taps a card or scans its QR code, and a permanent short link sends them to the destination you choose today — a Google review form, WhatsApp chat, Instagram profile, menu, or any safe URL. Change the destination in seconds without reprinting the card.

Built with **Next.js App Router**, **TypeScript**, **PostgreSQL**, **Prisma**, **Tailwind CSS**, and **Upstash Redis**.

---

## Features

- **One permanent link per card** — `/c/{code}` stays printed on the NFC tag and QR code forever.
- **Google Review flow first** — paste a Place ID or Google Maps link and TapLink builds the official write-a-review URL. WhatsApp, Instagram, menu/PDF, and custom URLs use the same pipeline.
- **Instant 302 redirects** — no permanent caching of destinations. Disable a card or change its link and the next scan follows immediately.
- **Fast redirect hot path** — `/c/[code]` runs in Node with an Upstash sliding-window rate limit and non-blocking scan logging.
- **Asynchronous scan logging** — timestamp, user agent, country, and device type are recorded after the response with `after()`, so analytics never slow the redirect.
- **Owner dashboard** — totals, 30-day chart, device breakdown, card list, and a live destination editor with per-link-type validation.
- **Superadmin panel** — overview analytics, searchable/filterable card table, bulk card generation, owner reassignment, disable/unassign, QR downloads, and CSV export for NFC programming.
- **Claim flow** — scan an unassigned card, sign in with a magic link, and the card becomes yours. Password sign-in can be enabled for local testing.
- **Dine module** — table-scoped QR/NFC menus, cart, UPI payment handoff, live order status, quick service requests, a live staff orders board, a repeating new-order alarm, and an 80mm thermal KOT print view.
- **Postgres-backed security** — signed-in users get server-side session checks; all data access goes through Prisma with explicit ownership checks.
- **Mobile-first UI** — responsive from a 390 px phone to a widescreen desktop.

---

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router) + React 19 |
| Language | TypeScript |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL 18 |
| ORM | Prisma |
| Auth | Custom session cookies + bcrypt |
| Rate limiting | Upstash Redis + `@upstash/ratelimit` |
| QR codes | `qrcode` (PNG + SVG) |
| Validation | Zod |
| Analytics | Postgres (MVP) |
| Deployment | Docker Compose on EC2 |

---

## How the redirect works

```text
NFC tap / QR scan
        │
        ▼
https://your-domain.com/c/{code}   (Edge route)
        │
        ├── active + safe URL  ──▶ 302 to destination
        │                            └─ scan logged after the response
        ├── unassigned         ──▶ 302 to /claim/{code}
        ├── disabled           ──▶ 302 to /unavailable?reason=disabled
        ├── unknown/bad code   ──▶ 302 to /unavailable?reason=unknown
        └── rate-limited       ──▶ 302 to /unavailable?reason=rate
```

Every redirect uses **302** (never 301), with `Cache-Control: no-store`, so a destination change or disable takes effect on the very next scan.

---

## Project structure

```text
src/
  app/
    c/[code]/route.ts             Redirect, rate limit, async scan log
    claim/[code]/                 Claim page for an unassigned card
    dashboard/                    Owner dashboard, card editor, claim-by-code
    admin/                        Superadmin overview, cards, bulk generation
    login/, admin/login/          Magic-link and password sign-in
    t/[code]/route.ts             Starts a table session, sets guest cookie, opens menu
    menu/                         Guest menu, cart, UPI handoff, live order status
    venue/                        Staff live orders board and service requests
    api/guest/state/              Guest order + bill polling endpoint
    api/qr/                       Public QR renderer for UPI payment links
    auth/callback/                Magic-link token exchange
    api/cards/[id]/qr/            Authenticated QR PNG/SVG
    api/admin/cards/export/       Admin CSV export
    unavailable/                  Friendly disabled/unknown/rate-limited page
  components/                     UI, chart, cards, icons
  lib/
    db.ts                         Prisma client
    auth.ts                       Session auth, password hashing, magic links
    card-service.ts               Card and scan queries
    admin-service.ts              Admin card queries and mutations
    dine-service.ts               Restaurant ordering, bills, and chat
    email.ts                      SMTP magic-link delivery
    links.ts                      Google Place ID parsing and link builders
    validation.ts                 Zod schemas
    dine-validation.ts            Guest order and service-request schemas
    guest-session.ts              HttpOnly table-session cookie helpers
    rate-limit.ts                 Upstash limiter (fails open)
    urls.ts                       Safe http(s) URL checks
  types/database.ts               Shared app DTO types
prisma/
  schema.prisma                   Plain Postgres schema
  migrations/                     Initial migration
  seed.ts                         Demo users, venue, tables, and menu
deploy/
  README-ec2.md                   EC2 deployment guide
```

---

## Getting started

### Prerequisites

- **Node.js 20+** and npm
- **Docker Desktop** for the local Postgres database
- Optional: an **Upstash Redis** database for redirect rate limiting

### 1. Install dependencies

```bash
npm install
```

### 2. Start local Postgres

```bash
docker compose -f docker-compose.dev.yml up -d
```

This starts a plain PostgreSQL 18 container on `127.0.0.1:5432` with:

- database: `taplink`
- user: `taplink`
- password: `taplink`

> Upgrading an existing Docker volume from PostgreSQL 16? PostgreSQL 18 uses a
> new data directory. Dump first with `./scripts/backup-db.sh`, recreate the
> volume, restore the dump, then run `npx prisma migrate deploy`. Never point an
> 18 container at a 16 data directory.

### 3. Configure environment variables

Copy the template:

```bash
cp .env.example .env.local
# Windows PowerShell: Copy-Item .env.example .env.local
```

For local development:

```dotenv
NEXT_PUBLIC_APP_URL=http://127.0.0.1:3001
DATABASE_URL=postgresql://taplink:taplink@127.0.0.1:5432/taplink?schema=public
NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true
```

Leave the SMTP and Upstash variables empty locally if you do not need them. Magic links are logged to the dev-server console when SMTP is omitted, and rate limiting fails open when Upstash is omitted.

### 4. Apply the database schema

```bash
npm run prisma:deploy
```

### 5. Seed demo data

```bash
npm run db:seed
```

This creates:

- `admin@taplink.test` / `TapLink-Test-2026!` — superadmin
- `owner@cafelumen.test` / `TapLink-Test-2026!` — owner
- **The Grand Hotel** demo venue
- three table links: `/t/grand01`, `/t/grand02`, `/t/grand03`
- a full demo menu

### 6. Run the app

```bash
npm run dev
```

Open <http://127.0.0.1:3001>.

The project runs on port **3001** locally so it can coexist with another app on 3000. Both `npm run dev` and `npm run start` already pass `-p 3001`.

---

## Create your superadmin

The seed script already creates a superadmin:

- `admin@taplink.test`
- `TapLink-Test-2026!`

To promote a different account, run this SQL against your Postgres database:

```sql
update users
set role = 'superadmin'
where lower(email) = lower('you@example.com');
```

New sign-ins default to the `owner` role.

### Optional: password sign-in

Magic links remain the default. For faster local testing, the sign-in pages can also show an email + password form:

1. Add `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN=true` to `.env.local` and restart the dev server.
2. Use the seeded accounts above, or set a password hash directly in the `users` table.

The toggle only appears when the flag is set, and the server action refuses password sign-in otherwise. Leave it disabled in production unless you also add password reset and account-management flows.

---

## Day-to-day flow

### Generate cards

Open **Admin → Cards → Generate cards**, choose how many cards and the code length (6–8 characters), and create them. New cards start as `unassigned`.

### Program NFC tags and print QR codes

Each card has one canonical URL:

```text
https://your-domain.com/c/{code}
```

- **NFC:** write that URL as an NDEF URI record with any writer app (for example, NFC Tools).
- **QR:** open the card in the owner dashboard or admin panel and download **PNG** or **SVG**.
- **Bulk:** export the admin card CSV — it includes `code`, `short_url`, `status`, `owner_email`, `label`, `link_type`, `destination_url`, `scan_total`, and `created_at` — and use it for programming or reconciliation.

### Claim a card

An owner can claim an unassigned card in two ways:

1. Tap/scan the card → `/c/{code}` redirects to `/claim/{code}` → sign in with a magic link → claim.
2. Sign in and enter the code at `/dashboard/claim`.

Claiming assigns the card to the signed-in owner and sets it to `active`. The owner then picks a link type and saves a destination. Until a destination is saved, scans show the friendly "not set up yet" page.

### Change a destination

Owner dashboard → open the card → choose one of the five link types:

| Type | What TapLink does |
| --- | --- |
| Google Review | Accepts a Place ID or a Google Maps link and builds `https://search.google.com/local/writereview?placeid=...` |
| WhatsApp | Normalizes a phone number into a `wa.me` chat link |
| Instagram | Accepts a profile/handle and builds an Instagram URL |
| Menu / PDF | Accepts any safe `http(s)` URL |
| Custom | Accepts any safe `http(s)` URL |

The form shows a live destination preview before saving. Unsafe schemes such as `javascript:` and `data:` are rejected client-side, server-side, and in the database.

### Disable, reassign, or unassign a card

Superadmins can do this from **Admin → Cards → [card]**:

- **Disable** — scans immediately show the friendly unavailable page; scans are not logged while disabled.
- **Re-enable** — returns the card to active.
- **Reassign** — move the card to another owner.
- **Unassign** — release it for claiming again.

---

## Dine module (restaurant ordering)

`restaurant.sql` adds a table-scoped ordering loop on top of the existing auth, QR/NFC, and admin system. It is additive — the card redirect and scan analytics stay untouched.

### What works now

**Guest**

- `/t/{table-code}` validates the table, creates an opaque table session, sets an HttpOnly cookie, and opens `/menu`.
- Venue banner, menu categories, search, item images, prices, quantity steppers, per-item notes, and a cart drawer.
- Guest name + mobile number, order note, and a manual UPI handoff: QR code, `upi://` intent link, optional UTR, and an “I’ve paid” action that moves the order to `pending_verification`.
- Live order tracker: Received → Preparing → Ready → Served. The guest page polls the order status every 4 seconds.
- Final bill card once the session is settled, with an itemized receipt modal, print/download, and WhatsApp sharing.
- Quick requests: Call waiter, Water, Bill please, Clean table. Each request appears on the staff board in realtime.

**Staff**

- `/venue` for the signed-in venue owner or a superadmin. Tabs: All, New, Preparing, Ready, Served, Unpaid, Platform.
- Order cards with table, guest name/phone, items, item notes, order note, total, and payment state.
- Accept & prepare, Decline, Mark ready, Mark served, Complete, Verify UPI, and Mark paid (cash).
- Final bill settlement: group a table’s orders, add tax or a discount, choose Cash / UPI / Card, then close the session and generate a bill snapshot.
- Printable receipts and WhatsApp sharing for settled bills, with an itemized breakdown and a receipt link.
- A repeating new-order alarm: while any order is still unaccepted, the board chimes every 3 seconds until staff accepts or declines it. Toggle it from the header.
- A print-only 80mm thermal KOT view: KOT number, table/room, timestamp, item quantities, and bold cooking notes. It auto-prints when you accept an order (toggle this in the header) and can be reprinted from any accepted order.
- Guest request strip with a Done action for each request.
- Polling updates and a 20-second refresh fallback.
- “Open guest menu” opens a seeded table link in a new tab for testing.

### Seed tables and demo login

After applying `restaurant.sql`, the demo venue has three table links:

| Link | Table |
| --- | --- |
| `/t/grand01` | Table 1 |
| `/t/grand02` | Table 2 |
| `/t/grand03` | Table 3 |

Open `/venue` as `owner@cafelumen.test` (owner) or `admin@taplink.test` (superadmin). Password sign-in must be enabled locally; see the password section above. If the owner profile does not exist when the SQL is first applied, the demo seed is skipped and can be rerun after creating the owner. The seeded UPI VPA (`thegrandhotel@upi`) is a placeholder — replace it with the venue's real VPA before using the QR handoff with real money.

### Dine data model

| Table | Purpose |
| --- | --- |
| `venues` | Restaurant profile, banner, currency, UPI VPA, owner |
| `venue_tables` | Table names and public table codes used by `/t/{code}` |
| `menu_categories`, `menu_items` | Menu structure and item availability/price snapshots |
| `guest_sessions` | Opaque table-session tokens and captured guest name/phone |
| `orders`, `order_items` | Order header, status, source, payment state, and line items |
| `bills` | Final bill snapshots: totals, payment method, itemized `items_snapshot`, and settlement time |
| `service_requests` | Water / bill / waiter / clean-table requests |

Guest access is scoped to the table-session cookie. Staff reads and writes are checked server-side against the signed-in user’s venue ownership or superadmin role.

### Scope for the next Dine phase

The video reference also includes guest–staff chat, a kitchen display, staff role management, menu editing, floor/rooms, reports, and third-party order entry. Those are **not** in this first slice. The current build intentionally stops at the core dine-in loop: scan → order → UPI handoff → live kitchen status → service requests, plus the repeating new-order alarm, the 80mm thermal KOT print view, and final bill settlement with printable receipts and WhatsApp sharing.

---

## Google Review setup

1. Open Google's [Place ID Finder](https://developers.google.com/maps/documentation/places/web-service/place-id).
2. Search for the business and copy its **Place ID** (for example, `ChIJN1t_tDeuEmsRUsoyG83frY4`).
3. In the card editor, choose **Google Review** and paste the Place ID — or paste the full Google Maps URL and TapLink will extract the ID.
4. Confirm the preview opens the official review form, then save.

No Google API key is required for this flow; TapLink only constructs the public review URL.

---

## Deploy to EC2

The production target is **one EC2 instance running Docker Compose**:

- Next.js app on port `3001`, behind Nginx or Caddy at `taplink-demo.duckdns.org`
- PostgreSQL 18 in Docker, bound to `127.0.0.1:5432`
- Prisma migrations applied automatically
- Seed data inserted idempotently

### Deploy from this machine

```powershell
.\scripts\deploy-ec2.ps1
```

The script:

1. Packages the source
2. Uploads it to `/home/ubuntu/taplink`
3. Runs `docker compose -f docker-compose.ec2.yml up -d --build`

### Deploy manually on the EC2 instance

```bash
cd /home/ubuntu/taplink
docker compose -f docker-compose.ec2.yml up -d --build
```

### Useful EC2 commands

```powershell
# Follow logs
.\scripts\ec2-logs.ps1

# Restart
.\scripts\ec2-restart.ps1

# Stop
.\scripts\ec2-stop.ps1
```

See `deploy/README-ec2.md` for DuckDNS, TLS, reverse-proxy samples, and the
full deployment guide. Use `<YOUR_EC2_IP>` only as a placeholder in commands;
do not commit the real public IP.

### Upstash

Create a Redis database at <https://console.upstash.com>, copy the REST URL and REST token, and add them to `.env`. The limiter uses a **90 requests / 1 minute sliding window** per client IP with the prefix `taplink:redirect`. If Upstash is missing or unreachable, the limiter fails **open** so printed cards are never taken offline by a Redis outage.

---

## Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_URL` | Yes | Public base URL, no trailing slash. Used for short links and auth redirects. |
| `DATABASE_URL` | Yes | PostgreSQL connection string. |
| `NEXT_PUBLIC_ENABLE_PASSWORD_LOGIN` | No | Set to `true` to show the email/password form. Magic links stay available. |
| `SMTP_HOST` | No | Enables magic-link emails when set with the other SMTP variables. |
| `SMTP_PORT` | No | SMTP port. |
| `SMTP_USER` | No | SMTP username. |
| `SMTP_PASSWORD` | No | SMTP password. Server-only. |
| `SMTP_SECURE` | No | Set to `true` for SMTPS. |
| `SMTP_FROM` | No | Display name and sender address. |
| `UPSTASH_REDIS_REST_URL` | No | Enables redirect rate limiting when set with the token. |
| `UPSTASH_REDIS_REST_TOKEN` | No | Upstash REST token. Server-only. |

Never commit `.env` or `.env.local`. Only `.env.example` belongs in version control.

---

## Security model

- **Session-based auth.** Sign-in creates a random session token stored in Postgres and set as an HttpOnly cookie.
- **Server-side authorization.** Owner pages verify that the signed-in user owns the card. Admin pages verify the `superadmin` role.
- **Table sessions are opaque.** `/t/{code}` issues a 48-character random token in an HttpOnly cookie; guest reads and writes are scoped to that table session.
- **Payments are manual.** The UPI handoff records a `pending_verification` state and an optional UTR. Staff explicitly verify or mark cash payment; no payment gateway secrets are stored.
- **Safe redirects only.** Destinations must match `^https?://` at the database, server, and UI layers. `javascript:`, `data:`, and other schemes are rejected.
- **No redirect caching.** Every response is 302 with `Cache-Control: no-store`.
- **CSV injection guard.** Cells starting with `=`, `+`, `-`, `@`, tab, or carriage return are prefixed with `'` before export.
- **Scan logging is best-effort.** Logging runs after the redirect and never blocks or fails a scan.
- **Rate limiting fails open.** A Redis outage does not take cards offline; it only removes abuse protection temporarily.

---

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Production build |
| `npm run start` | Serve the production build |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm run prisma:generate` | Generate the Prisma client |
| `npm run prisma:migrate` | Create/apply a local migration |
| `npm run prisma:deploy` | Apply migrations |
| `npm run db:seed` | Seed users, venue, tables, and menu |

---

## Troubleshooting

**Magic link emails are not arriving**
Set the SMTP variables in `.env` or `.env.local`. If SMTP is omitted, the magic-link URL is printed to the server console instead.

**“Upstash Redis is not configured” warning**
Expected without Upstash credentials. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to enable limiting.

**I need to reset local data**

```powershell
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml up -d
npm run prisma:deploy
npm run db:seed
```

**Port 3001 is in use**
The app is pinned to 3001 to avoid colliding with another project on 3000. To use a different port, update the `dev`/`start` scripts in `package.json`, `NEXT_PUBLIC_APP_URL` in `.env.local`, and the port mapping in `docker-compose.ec2.yml`.

---

## MVP notes

- Analytics are stored in Postgres and aggregated on demand; there is no separate warehouse.
- Country comes from hosting headers when available (`x-vercel-ip-country`, with Cloudflare equivalents supported); locally it is usually empty.
- Scan logging is intentionally lossy under extreme load — availability of the redirect is prioritized over perfect analytics.
- Each card has one active destination; campaign scheduling, A/B routing, custom domains, and billing are out of scope for this MVP.
- Dine payments are manually verified UPI or cash. KDS, staff roles, menu editing, and third-party order entry are still on the roadmap.

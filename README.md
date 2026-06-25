# Quest Transport

A professional logistics platform for a Chicago-area regional carrier: broker quote intake
with an automated rate-evaluation engine, plus the operational back office (loads, driver pay,
invoicing, brokers, documents, reporting, compliance). Architected so a freight-brokerage side
can be switched on later without rewriting the core.

**Stack:** Next.js (App Router) · TypeScript · Tailwind CSS · Prisma · SQLite (→ Postgres-ready).

---

## Run it (zero paid API keys required)

```bash
npm install
npm run setup     # generate Prisma client + create SQLite DB + seed demo data
npm run dev       # http://localhost:3000
```

The MVP runs fully with **no API keys**: mileage falls back to manual entry, and notifications
are logged on-screen. Add keys in `.env` to switch on live integrations (see below).

- **Public site:** http://localhost:3000 (home, `/quote`, `/about`, `/lanes`, `/contact`)
- **Operator login:** http://localhost:3000/login — default password **`quest`** (change `ADMIN_PASSWORD` in `.env`)

### Useful scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build (runs `prisma generate` first) |
| `npm run setup` | Generate client, push schema, seed |
| `npm run db:reset` | Wipe + recreate + reseed the database |
| `npm run db:seed` | Reseed only |

---

## What's built

**Operations (private, behind login)**

- **Dashboard** — incoming broker quotes ranked and color-coded (green = accept-eligible,
  amber = counter, red = decline), each showing offered $/mi vs. your floor, miles, equipment,
  appointment windows, and **which trucks are genuinely free + home-feasible**. One-tap
  Accept / Counter (pre-filled, editable) / Decline. Live capacity panel with per-driver
  hours-used-today inputs. You confirm every load — nothing is auto-booked.
- **Active Loads** — quote → load conversion with the full lifecycle
  Assigned → In Transit → Delivered → POD Received → Invoiced → Paid; filters, documents, reassign.
- **Settlements / Driver Pay** — auto pay calc per load (owner-op 80/20, company 60/40), per-period
  per-driver statements, running totals, print-to-PDF.
- **Invoicing & Payments** — auto-invoice on POD received, aging buckets (current/30/60/90),
  overdue flagging, optional factoring per invoice.
- **Brokers (CRM)** — one record per broker with history + **FMCSA authority/bond check**.
- **Documents** — rate cons / BOLs / PODs auto-filed per load, upload from desktop or phone.
- **Reports** — **per-truck P&L** (rev/mi, cost/mi, margin, "clears financing?"), lane RPM, broker
  performance, period margins.
- **Compliance** — CDL / med-card / insurance expirations with reminders, IFTA miles by state,
  maintenance log.
- **Settings** — pricing rules (floors, counter rate, per-lane overrides, day-of-week adjustments),
  trucks & drivers, company profile, notification preferences.

**Future brokerage** — nav items + data model scaffolded (Loads Board, Carriers, Shipper Quote
Portal); UIs are clearly-labeled stubs, not built yet.

---

## Architecture notes

The pieces most likely to be reused or swapped are **isolated, standalone modules** under
`src/lib/` — the rate engine and mileage logic are deliberately not buried in any page, so the
same engine can later power a shipper quote tool and a brokerage loads board:

- `src/lib/rate-engine/` — **pure** rate evaluation + dashboard triage (no DB/Next imports).
- `src/lib/mileage/` — provider seam: Google Distance Matrix + manual fallback, with a
  **PC\*MILER placeholder** for truck-accurate miles (`src/lib/mileage/pcmiler.ts`).
- `src/lib/hos/` — hours-of-service / home-overnight feasibility as one swappable function
  (drop-in point for a live ELD feed like Motive/Samsara).
- `src/lib/pay/`, `src/lib/pricing.ts`, `src/lib/capacity.ts`, `src/lib/fmcsa/`,
  `src/lib/notifications/` — settlement math, floor resolution, fleet feasibility, authority
  checks, and notification fan-out (always logs on-screen; emails/texts when keys exist).

### Rate logic (implemented exactly as specified)

```
offered_rpm = offered_rate / trip_miles
offered_rpm ≥ accept_floor  AND a truck is free AND the round trip is home-feasible → Accept-eligible
offered_rpm ≥ counter_floor → Counter (at your configured counter rate)
otherwise                   → Decline (configurable to counter instead)
```

A load is **never** surfaced as acceptable unless a truck is genuinely free *and* the assigned
driver can complete the round trip and get home within legal hours today (default 11h drive /
14h duty, configurable). Failures show as **"Not home-feasible today"** rather than being offered.

`trip_miles` basis is configurable in Settings (round-trip all-in vs. loaded one-way).

---

## Switching on integrations

Set these in `.env` (all optional — blank = fallback mode):

| Variable | Enables |
| --- | --- |
| `GOOGLE_MAPS_API_KEY` | Auto mileage (Distance Matrix). Blank → manual entry. |
| `FMCSA_WEBKEY` | Inline broker authority/bond lookups. Blank → SAFER link. |
| `ANTHROPIC_API_KEY` | Rate-con / screenshot auto-fill (Claude). Blank → upload guides manual entry. |
| `RESEND_API_KEY` | Email notifications. Blank → on-screen only. |
| `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` / `TWILIO_FROM_NUMBER` | SMS notifications. |

### Rate-con auto-fill (upload a PDF/screenshot → fields populate)

Both the broker quote form and the operator "New quote" page (`/quotes/new`) have an
**upload-to-auto-fill** dropzone. Drop a rate confirmation PDF or a screenshot and the fields
populate into an editable draft you review before submitting — nothing auto-submits.

The extraction engine is an isolated, swappable module (`src/lib/extraction/`) mirroring the
mileage seam. It ships with the full plumbing built and **Claude wired as a clearly-marked stub**.
To switch on automatic extraction (~15 min): `npm i ai @ai-sdk/anthropic`, set `ANTHROPIC_API_KEY`,
and follow the 3-step note in `src/lib/extraction/claude.ts`. With no key, the upload simply guides
manual entry — the zero-key MVP keeps working.

---

## Migrating to Postgres (Supabase) later

The schema avoids SQLite-only features and keeps "enums" as string columns (defined as TS unions
in `src/lib/constants.ts`). To move:

1. In `prisma/schema.prisma`, set `datasource db { provider = "postgresql" }`.
2. Point `DATABASE_URL` at your Postgres/Supabase connection string.
3. `npx prisma migrate dev` (or `db push`) and reseed.

No application code changes required. (Local document uploads write to `/public/uploads`; swap
that for Vercel Blob / S3 when you deploy — the `Document` row + URL contract stays the same.)

---

## Note on seed data

The fleet (drivers, trucks), brokers, and sample quotes/loads are **realistic placeholders** so the
app is immediately usable. Replace the roster with your real trucks and drivers in
**Settings → Trucks & drivers**, and your real MC/DOT/insurance in **Settings → Company profile**.

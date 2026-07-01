# Job Radar

A live dashboard that watches company career pages / ATS boards and surfaces
new job postings the moment they appear — with in-app toasts, browser
notifications, and an optional Discord webhook.

Built with **Next.js 14 (App Router) + TypeScript + Tailwind + Prisma +
PostgreSQL**. Live updates use **Server-Sent Events**. Polling runs in a
separate **background worker** so the API is never blocked.

---

## Features

- Add companies with a name, careers URL, and ATS type
- Auto-detects Greenhouse / Lever / Ashby / Workday from the URL
- Per-company **check interval** with a safe floor (60s default, 15s for favorites)
- Fetchers: **Greenhouse**, **Lever**, **Ashby**, plus a **polite HTML fallback**
- Deduplicates jobs by `(company, sourceJobId)` and stores a content hash
- Marks postings inactive when they vanish from the source
- Live dashboard with SSE updates, toasts, and browser notifications
- Discord webhook fan-out for every new job
- Filters by keyword, location, company, favorites-only, closed/active

---

## Quick start

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the database

Copy the example env file and point `DATABASE_URL` at a Postgres instance:

```bash
cp .env.example .env
# Then edit .env
```

The simplest option is a local Docker Postgres:

```bash
docker run --name job-radar-pg -e POSTGRES_PASSWORD=postgres -p 5432:5432 -d postgres:16
```

### 3. Create the schema

```bash
npx prisma migrate dev --name init
npx prisma generate
```

### 4. Seed sample companies (Vercel + Netflix)

```bash
npm run prisma:seed
```

### 5. Start the app

In two terminals:

```bash
# Terminal 1 – Next.js
npm run dev

# Terminal 2 – background poller
npm run worker
```

Open <http://localhost:3000>.

---

## How to use

### Add companies

Go to **/companies** and add a career URL. Leave "ATS type" on
**Auto-detect** for common ATS hosts (`boards.greenhouse.io/…`,
`jobs.lever.co/…`, `jobs.ashbyhq.com/…`). For anything else, pick
**CUSTOM** and the polite HTML scraper will do a best-effort job.

- **Check interval** — how often the worker polls this company (seconds).
  The server clamps this to `MIN_CHECK_INTERVAL_SECONDS` (default 60).
- **Favorite** — allows a lower floor (`MIN_FAVORITE_INTERVAL_SECONDS`,
  default 15) so you can poll a shortlisted company more aggressively.
- **Enabled** — toggle to pause monitoring without deleting history.

Hit **Check** to run an ad-hoc poll for a single company. Any new posting
is fanned out via SSE and shows up on the dashboard immediately.

### Notifications

- **In-app toast** — always on, appears bottom-right for every new job.
- **Browser notification** — click **Enable browser notifications** on the
  dashboard or in **/settings**. The browser will ask for permission.
- **Discord** — set `DISCORD_WEBHOOK_URL` in `.env` and restart. Every new
  job posts a rich embed. Failures are recorded in the `Notification`
  table with status `FAILED`.

---

## Configuration

All configuration lives in `.env` (see `.env.example`).

| Variable | Default | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | – | Postgres connection string |
| `APP_URL` | `http://localhost:3000` | Where the worker POSTs check requests |
| `DISCORD_WEBHOOK_URL` | – | Optional Discord webhook |
| `WORKER_TICK_MS` | `5000` | How often the worker inspects the queue |
| `MIN_CHECK_INTERVAL_SECONDS` | `60` | Floor for regular company polls |
| `MIN_FAVORITE_INTERVAL_SECONDS` | `15` | Floor for favorites |
| `FETCH_USER_AGENT` | `JobRadar/0.1 (…)` | UA sent on outbound HTTP |
| `FETCH_TIMEOUT_MS` | `15000` | Fetch abort timeout |

---

## API surface

| Method | Path | Notes |
| --- | --- | --- |
| `GET` | `/api/companies` | List companies with job counts |
| `POST` | `/api/companies` | Create — auto-detects ATS if omitted |
| `PATCH` | `/api/companies/:id` | Update any field |
| `DELETE` | `/api/companies/:id` | Removes the company and its jobs |
| `GET` | `/api/jobs` | Filters: `companyId`, `q`, `location`, `favorites=1`, `showInactive=1`, `limit` |
| `POST` | `/api/check/:companyId` | Run a poll now |
| `POST` | `/api/check-all` | Poll every enabled company sequentially |
| `GET` | `/api/events` | SSE stream (`hello`, `job`, `check` events) |
| `GET` | `/api/settings` | Read-only server settings snapshot |

---

## Project layout

```
prisma/
  schema.prisma         Company / Job / Notification models
  seed.ts               2 sample companies
src/
  app/                  Next.js App Router pages + API routes
  components/           React UI (Dashboard, CompaniesPage, JobCard, Toast)
  lib/
    prisma.ts           Shared Prisma client
    events.ts           In-process EventEmitter (SSE bus)
    check.ts            checkCompany / checkAllEnabled
    notifications.ts    Discord webhook fan-out
    ats/
      index.ts          Dispatcher + detect re-export
      greenhouse.ts     Greenhouse public API
      lever.ts          Lever public API
      ashby.ts          Ashby public API
      fallback.ts       Polite HTML scraper
      detect.ts         URL → AtsType auto-detection
  worker/
    index.ts            Background poller (npm run worker)
```

---

## Limitations & things to know

- **Single-node SSE.** The event bus is an in-process `EventEmitter`. If you
  run multiple Next.js instances behind a load balancer, only clients
  connected to the same instance that performed the check will see the
  live update. For multi-node deployment, swap it for Redis pub/sub or
  Postgres `LISTEN/NOTIFY`.
- **Fallback scraper is basic.** It parses static HTML anchors. Sites that
  render jobs with JavaScript (Workday, iCIMS, some SmartRecruiters
  boards) will return few or no results. Real Workday support needs a
  dedicated fetcher.
- **No auth.** Anyone with access to the dashboard can add/delete companies.
  Put it behind your own auth layer before exposing it publicly.
- **`sourceJobId` for the fallback is the apply URL.** If a company changes
  its URL structure, old and new listings will look different and the old
  one will go inactive.
- **Discord webhook secret is server-side.** The UI can see whether it's
  configured but never the URL itself.
- **Polling is polite by default.** The `MIN_*_INTERVAL` floors are
  enforced at both the API and the worker. Please don't crank them down
  when polling real sites you don't own.
- **No persistent job queue.** If the worker crashes mid-tick, the affected
  company just gets picked up on the next tick — nothing is lost, but
  in-flight checks are not resumed.

---

## Development tips

- `npm run prisma:studio` opens a browser UI for the DB.
- `npm run prisma:reset` wipes and re-migrates (destructive).
- Bump `FETCH_TIMEOUT_MS` if you have slow upstreams.
- To silence the browser cache, the SSE endpoint sets `Cache-Control:
  no-cache, no-transform` and a heartbeat every 20s.

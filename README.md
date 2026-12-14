# Quantum Job Hunter AI

A private, single-user job monitor for an engineer in Hannover, Germany. Next.js 15 App Router, TypeScript, Tailwind CSS 4, React hooks, Zod, Prisma 6, PostgreSQL and a long-running Node cron worker. The demo is synthetic; company names and logos illustrate layout only and do not imply actual vacancies or affiliation.

![Dashboard with simulated jobs](dashboard.png)

## 1. Try it without accounts

Use Node 22.13+ and npm. From the project root:

```sh
npm ci
npx prisma generate
DEMO_MODE=true npm run dev -- --hostname 127.0.0.1
```

Visit http://localhost:3000. No PostgreSQL, paid API calls, or Telegram deliveries occur in demo mode. The scan button simulates a completed scan. Saved jobs and statuses persist in this browser's `quantumJobs` localStorage key. Development defaults to demo without DATABASE_URL. Do not expose the development server publicly.

## 2. Configure a live installation

Copy `.env.example` to `.env`. Never commit `.env`. Generate separate random alphanumeric values for `DASHBOARD_PASSWORD` and `POSTGRES_PASSWORD`, e.g. `openssl rand -hex 32` twice. Use the username **owner**. Set DEMO_MODE=false. Compose supplies its own DATABASE_URL and always runs live. Before your first scan:

1. **Sources:** configure at least one of the options below. Only import data you have rights to process and send to a model. Check board terms, provider quotas and retention rules.
2. **OpenRouter:** set `OPENROUTER_API_KEY` and verify that `OPENROUTER_MODEL` supports JSON object responses. The default is `openai/gpt-4o-mini`. Each unscored listing costs one model request per attempted scan. Set spending limits with your provider. The model receives preferences, title, location and the first 16,000 description characters. Responses are validated, not verified facts. Read the original ad and only use truthful resume keywords.
3. **Telegram:** create a bot with @BotFather, save its token as `TELEGRAM_BOT_TOKEN`, then send `/start` from your phone. Obtain your private chat ID from `message.chat.id` in the Bot API `getUpdates` response for your own bot. Set `TELEGRAM_CHAT_ID`. Never publish the token or log bot request URLs. Enable Telegram notifications on your phone.
4. **Preferences:** edit `lib/profile.ts` to change the Hannover profile. Rebuild after editing. The worker snapshots the preferences into User on a scan. Existing jobs are not automatically rescored. Search terms for collection are separate from ranking.

### Connecting the five boards

These are **feed connectors and optional indexed search**, not direct access to proprietary board databases. No login scraping, private endpoints or embedded credentials. Without a configured endpoint or search key a source is skipped. A feed takes precedence over indexed search for its board.

| Board | Direct authorized feed | Indexed application domains |
|---|---|---|
| LinkedIn Jobs | `LINKEDIN_FEED_URL` | linkedin.com |
| StepStone | `STEPSTONE_FEED_URL` | stepstone.de |
| Indeed | `INDEED_FEED_URL` | indeed.com, indeed.de |
| Bundesagentur für Arbeit | `BA_FEED_URL` | arbeitsagentur.de |
| Heise Jobs | `HEISE_FEED_URL` | heise.de, heise-jobs.de |

**Option A — recommended for predictable coverage.** Supply trusted HTTPS endpoints for licensed exports or your own adapters. Each must answer GET with a JSON array of up to 1,000 current jobs matching your search. Board landing pages, raw HTML, RSS and partner-specific schemas are not accepted. Map them upstream. A malformed batch fails that source, not the others. Example:

```json
[
  {
    "title":"AI Engineer", "company":"Example GmbH", "location":"Hannover Hybrid",
    "url":"https://example.org/jobs/42", "description":"Build Python and RAG services.",
    "posted":"2026-02-12T09:00:00+01:00", "salary":"€65k–75k", "annualEur":70000
  }
]
```

`posted`, `salary` and `annualEur` are optional. Use ISO timestamps, plain text, and a comparable gross annual EUR integer for salary trends. Unknown figures are not treated as zero. Each URL must be HTTPS.

**Option B — no custom feed.** Set `SERPAPI_KEY` for [Google Jobs via SerpApi](https://serpapi.com/google-jobs-api). Each uncovered board triggers one first-page search per scan in Germany with `JOB_QUERY` plus its name. Only results with recognized board application URLs are accepted. This is best-effort discovery, not exhaustive coverage; query wording, indexing and regional availability can lead to zero results. Relative posted times are approximate; missing data remains blank. This path does not guess annual salary from free text. Tune `JOB_QUERY` and inspect **Job sources** after a scan.

## 3. Deploy

### Docker Compose (recommended)

Use Docker Engine and Compose v2+. With `.env` complete:

```sh
docker compose config -q
docker compose up --build -d
docker compose ps -a
docker compose logs -f worker web
```

PostgreSQL persists in the `jobs` volume. The `migrate` service should exit 0 before web and worker start. Open http://127.0.0.1:3000, sign in and press **Run scan**. Check Job sources for counts and errors. Basic authentication is for a private installation only. Keep localhost binding or serve through an authenticated HTTPS reverse proxy with access controls and rate limits. Back up PostgreSQL and test restores before upgrades. `docker compose down` preserves data; `down -v` deletes it.

### Without Docker

Provision a dedicated PostgreSQL database, set `DATABASE_URL` in `.env` to its actual connection URI with encoded password and appropriate TLS parameters. Use Node 22.13+.

```sh
npm ci
npx prisma migrate deploy
npm run build
npm run start -- --hostname 127.0.0.1
# Separate supervised terminal, same environment:
npm run worker
```

The worker must stay running for both manual requests and the 07:00 Europe/Berlin schedule (DST-aware). If offline at 07:00, run a manual scan. `npm run scan` runs once without the daemon; use it instead of a second scheduler. Example external crontab on a Berlin-time host: `0 7 * * * cd /opt/quantum-job-hunter && /usr/bin/npm run scan`. Without the daemon manual dashboard requests wait until a worker runs.

## Architecture

```mermaid
flowchart LR
  UI[Next.js dashboard] --> API[App Router endpoints]
  API --> DB[(PostgreSQL via Prisma)]
  Cron[07:00 Berlin cron] --> Q[Scan queue]
  DB <--> Q
  Q --> W[Worker]
  W --> F[Authorized feeds or SerpApi]
  F --> V[Zod validation and normalization]
  V --> DB
  W --> AI[OpenRouter JSON scoring]
  AI --> A[Validated score and skills]
  A --> DB
  DB --> N[Outbox: new score above 7]
  N --> T[Telegram Bot API]
```

- `app/`: server-rendered data, client dashboard, responsive charts and icon. Job summaries load together; full job details load on demand. Search by role/company/skill; use Filters for location, source, minimum score, discovery date or status. Click a row to review fit and choose Applied, Interview, Offer, Rejected or Ignored. Find hidden jobs using the Ignored filter. Applying on an external site and recording status are separate actions. Dashboard statistics include ignored jobs. Charts use discovery day in Berlin; salary groups use UTC month. Match distribution rounds down to integer buckets.
- `middleware.ts`: private Basic authentication and custom-header requirement on writes. `GET /api/jobs?id=…` returns details. `PATCH /api/jobs` accepts `{ "id":"…", "saved":true, "status":"Applied" }` with either or both changes. `POST /api/scan` enqueues; `GET /api/scan` reads latest state. Writes require `x-quantum: 1`.
- `worker.ts`, `lib/db.ts`, `lib/pipeline.ts`: the worker polls every 5 seconds. A unique active scan key and conditional claim avoid overlapping work. Heartbeats expire after five minutes; a subsequent enqueue releases stale work. Check worker logs if scans stall.
- `lib/sources.ts`: URL normalization removes common tracking parameters, sorts query fields and trims trailing slashes. Separate database uniqueness on canonical URL **or** normalized title/company prevents repeat inserts under concurrency. First source wins. This intentionally merges same-titled openings at one company across locations and can miss duplicates when both URL and wording change.
- `lib/scoring.ts`, `lib/telegram.ts`: up to 500 oldest pending listings per scan. Failed or missing AI calls stay pending. A successful first score strictly above 7 atomically creates one outbox row. New means first discovered, not posted today. First import can generate many messages. Without Telegram credentials the backlog waits; on configuration it drains. Failed deliveries retry on subsequent scans up to five attempts. A crash after Telegram accepts but before persistence can cause redelivery. Inspect unsent rows and provider errors before retrying manually.
- `prisma/`: versioned schema and SQL migration for User, Job, JobSource, Notification, Application, SavedJob and Scan. `lib/demo.ts` supplies isolated fixtures. No multi-tenant isolation; intended for a personal job search. At high volumes move summary filtering and aggregates to PostgreSQL and add a retention policy before scaling.

## Verification

```sh
npm test
# Optional integration test: use ONLY a disposable, empty, dedicated database.
export TEST_DATABASE_URL='postgresql://USER:PASSWORD@localhost:5432/quantum_test'
DATABASE_URL="$TEST_DATABASE_URL" npx prisma migrate deploy
npm test
npm run build
```

The integration test writes fixtures and leaves them for inspection. Recreate the disposable database before rerunning. It mocks feed, model and Telegram HTTP calls, but uses real PostgreSQL constraints and transactions. Before relying on alerts, verify a live scan with a small permitted feed, confirm the score and phone delivery, then rescan unchanged data to confirm no repeat notification. No external accounts, live services or hosted deployment are bundled.

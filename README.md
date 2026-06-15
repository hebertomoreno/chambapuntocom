# Chamba.com

Job aggregator for remote and hybrid roles in Mexico. Scrapes Greenhouse, Lever, Ashby, and Howdy; stores jobs in Postgres; serves them through a Next.js frontend.

---

## Prerequisites

| Tool | Version | Install |
|---|---|---|
| Node.js | 22+ | `brew install node` or [nvm](https://github.com/nvm-sh/nvm) |
| Python | 3.9+ | `brew install python` |
| PostgreSQL | 14+ | `brew install postgresql@14` |

---

## First-time setup

### 1. Install Python dependencies

```bash
pip3 install httpx python-slugify structlog pydantic asyncpg
```

### 2. Install Node.js dependencies

```bash
cd apps/web
npm install
cd ../..
```

### 3. Start Postgres and create the database

```bash
# Start Postgres (once — it runs in the background)
brew services start postgresql@14

# Create the database
createdb chamba

# Run the migration (creates jobs, saved_searches, bookmarks tables)
psql chamba -f supabase/migrations/001_initial.sql
```

---

## Fetching jobs

Run the collector from the repo root. It hits all scrapers and writes results to the database.

```bash
DATABASE_URL="postgresql://$(whoami)@localhost:5432/chamba" python3 workers/collector.py
```

The collector runs these scrapers in order:

| Scraper | Source | Companies |
|---|---|---|
| `packages/scrapers/greenhouse.py` | Greenhouse ATS API | Bitso, Wizeline |
| `packages/scrapers/lever.py` | Lever ATS API | Kavak (and others) |
| `packages/scrapers/ashby.py` | Ashby ATS API | (configured but no active boards yet) |
| `packages/scrapers/howdy.py` | howdylatam.com (HTML scrape) | All Howdy listings |

Expected output:

```
collector_start        db=localhost:5432/chamba
scraper_done           source=greenhouse count=13
scraper_done           source=lever      count=5
scraper_done           source=ashby      count=0
scraper_done           source=howdy      count=25
db_write_done          inserted=38 updated=0
collector_done         total=38
```

### How filtering works

A job is included only if ANY of these are true:
- `location` contains Mexico, México, MX, CDMX, Guadalajara, Monterrey, or Jalisco
- `location` contains "remote" AND the description/tags mention LATAM, Mexico, CST, or MST
- The scraper is Howdy (LATAM-focused platform — all non-Mexico locations are excluded explicitly)

### Deduplication

Each job gets a `fingerprint = sha256(company_slug + ":" + normalize_title(title))`. On insert, `ON CONFLICT (fingerprint) DO UPDATE` updates `scraped_at` and `is_active` without creating duplicates.

---

## Running the web app

```bash
cd apps/web
DATABASE_URL="postgresql://$(whoami)@localhost:5432/chamba" npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

The API route (`/api/jobs`) reads from Postgres when `DATABASE_URL` is set. If the variable is not set, it falls back to scraping live — useful for one-off testing without a database.

---

## Typical daily workflow

```bash
# 1. Fetch fresh jobs (run as often as you want — safe to re-run)
DATABASE_URL="postgresql://$(whoami)@localhost:5432/chamba" python3 workers/collector.py

# 2. Start the web app
cd apps/web
DATABASE_URL="postgresql://$(whoami)@localhost:5432/chamba" npm run dev
```

---

## Environment variables

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes (for DB mode) | Postgres connection string |
| `LOG_LEVEL` | No | `INFO` (default) or `DEBUG` |
| `REDIS_URL` | No | For BullMQ job queue (Phase 2) |
| `PLAYWRIGHT_HEADLESS` | No | `true` — for Workday scraper (Phase 3) |

For local development, `DATABASE_URL` is:

```
postgresql://<your-mac-username>@localhost:5432/chamba
```

Copy `.env.example` to `.env` and fill in your values.

---

## Adding a new job source

### Option A — ATS with a public API (Greenhouse / Lever / Ashby)

Add the company slug to the `COMPANIES` list in the relevant scraper:

```python
# packages/scrapers/greenhouse.py
COMPANIES = [
    "bitso",
    "wizeline",
    "your-new-company",  # add here
]
```

The slug is the board identifier used in the ATS URL, e.g.:
- Greenhouse: `https://boards.greenhouse.io/your-new-company`
- Lever: `https://jobs.lever.co/your-new-company`
- Ashby: `https://jobs.ashbyhq.com/your-new-company`

Then do the same in the TypeScript scrapers list in `apps/web/lib/scrapers.ts` so the live-scrape fallback also picks it up.

### Option B — Custom source (like Howdy)

1. Create `packages/scrapers/mysource.py` extending `BaseScraper`
2. Implement `async def fetch(self) -> list[Job]`
3. Add it to `workers/collector.py`:

```python
from packages.scrapers.mysource import MySourceScraper

scrapers = [
    GreenhouseScraper(),
    LeverScraper(),
    AshbyScraper(),
    HowdyScraper(),
    MySourceScraper(),   # add here
]
```

4. Add a TypeScript equivalent in `apps/web/lib/scrapers.ts` and call it in `fetchAllJobs()`.

---

## Database

Schema lives in `supabase/migrations/001_initial.sql`. Key tables:

- **`jobs`** — all scraped listings, deduplicated by `fingerprint`
- **`saved_searches`** — user-saved search queries (Phase 4)
- **`bookmarks`** — user-bookmarked jobs (Phase 4)

Useful queries:

```sql
-- How many jobs per source?
SELECT source, COUNT(*) FROM jobs GROUP BY source ORDER BY COUNT(*) DESC;

-- Most recent jobs
SELECT title, company, work_type, posted_at FROM jobs
WHERE is_active = true
ORDER BY posted_at DESC NULLS LAST
LIMIT 20;

-- Mark stale jobs inactive (run after each scrape cycle)
UPDATE jobs SET is_active = false
WHERE scraped_at < NOW() - INTERVAL '3 days';
```

---

## Deploying to production

When ready to go public, swap `DATABASE_URL` for a hosted Postgres URL. No code changes needed.

```bash
# 1. Point to hosted DB (Neon, Supabase, Railway, etc.)
export DATABASE_URL="postgresql://user:password@host:5432/dbname"

# 2. Run migration once
psql $DATABASE_URL -f supabase/migrations/001_initial.sql

# 3. Populate
python3 workers/collector.py

# 4. Deploy the Next.js app to Vercel / Railway with DATABASE_URL set in env
```

For automatic refreshing in production, run `collector.py` on a cron schedule:

```bash
# crontab -e — refresh jobs every 2 hours
0 */2 * * * cd /path/to/chamba && DATABASE_URL="..." python3 workers/collector.py >> /var/log/chamba-collector.log 2>&1
```

---

## Project structure

```
/
├── apps/
│   └── web/                    Next.js 14 frontend
│       ├── app/
│       │   ├── page.tsx        Main job listing page
│       │   ├── layout.tsx      Root layout + metadata
│       │   └── api/jobs/       GET /api/jobs — reads from DB or scrapes live
│       ├── components/         JobCard, FilterBar, Header, badges
│       └── lib/
│           ├── db.ts           Postgres client (postgres.js)
│           ├── scrapers.ts     TypeScript scrapers (live-scrape fallback)
│           └── types.ts        Shared Job type
├── packages/
│   ├── shared/schema.py        Job dataclass + fingerprint logic
│   └── scrapers/               One file per source
│       ├── base.py             BaseScraper (httpx + rate limiting)
│       ├── greenhouse.py
│       ├── lever.py
│       ├── ashby.py
│       └── howdy.py
├── workers/
│   └── collector.py            Runs all scrapers → writes to Postgres
├── supabase/
│   └── migrations/
│       └── 001_initial.sql     Creates all tables and indexes
├── docker-compose.yml          Postgres + Redis (optional, if you prefer Docker)
├── pyproject.toml              Python dependencies
└── .env.example                All required environment variables
```

# Job aggregator — project brief for Claude Code

## What we're building

A public web product that aggregates remote and hybrid job listings in Mexico from multiple sources:
- **ATS APIs** (Greenhouse, Lever, Ashby) — public JSON endpoints, no auth required
- **Workday** — headless scraping via Playwright (no public API)
- **LinkedIn** — RSS feed queries
- **Indeed** — RSS feed
- **Wellfound** — public API
- **Himalayas** — public JSON feed

Target users: professionals in Mexico (and LATAM) looking for remote/hybrid roles, especially in tech, fintech, and product management.

## Tech stack

- **Frontend**: Next.js 14 (App Router) + Tailwind CSS + TypeScript
- **Backend**: Python FastAPI (shares code with existing ATS scanner adapters)
- **Database**: Supabase (Postgres + auth + storage)
- **Job queue**: BullMQ + Redis (for scheduled scraping)
- **Search**: pg_trgm for fuzzy search; pgvector for semantic search later
- **Hosting**: Railway (backend + workers), Vercel (frontend)

## Monorepo structure

```
/
├── CLAUDE.md                  ← you are here
├── apps/
│   ├── web/                   ← Next.js frontend
│   └── api/                   ← FastAPI backend
├── packages/
│   ├── scrapers/              ← Python scraper modules (one per source)
│   │   ├── base.py
│   │   ├── greenhouse.py
│   │   ├── lever.py
│   │   ├── ashby.py
│   │   ├── workday.py
│   │   └── linkedin_rss.py
│   └── shared/
│       └── schema.py          ← canonical Job dataclass + validation
├── workers/
│   └── collector.py           ← BullMQ-style scheduled job runner
├── supabase/
│   └── migrations/            ← SQL migration files
└── docker-compose.yml
```

## Canonical job schema

Every scraper must normalize to this shape before writing to the DB:

```python
@dataclass
class Job:
    id: str                    # uuid, generated on insert
    external_id: str           # source's own ID (for dedup)
    title: str
    company: str
    company_slug: str          # lowercase, hyphenated
    location: str              # raw string from source
    country_code: str          # "MX", "REMOTE", etc.
    work_type: str             # "remote" | "hybrid" | "onsite"
    salary_min: int | None
    salary_max: int | None
    currency: str | None       # "MXN" | "USD" | None
    description: str           # full HTML or markdown
    tags: list[str]            # normalized skills/keywords
    source: str                # "greenhouse" | "lever" | "ashby" | "workday" | etc.
    source_url: str            # canonical URL for this job on the source
    apply_url: str             # direct application link
    posted_at: datetime | None
    scraped_at: datetime       # when we fetched it
    is_active: bool            # set False when job disappears from source
    fingerprint: str           # sha256(company_slug + title_slug) for dedup
```

## Deduplication logic

1. Compute `fingerprint = sha256(f"{company_slug}:{normalize_title(title)}")` 
2. On insert, check if fingerprint already exists in DB
3. If exists and `posted_at` is newer, update `scraped_at` and `is_active`; skip otherwise
4. Fuzzy near-duplicate check: Levenshtein distance < 0.15 on `(company + title)` = same job

## Filtering for Mexico remote/hybrid

Apply at ingestion time. A job qualifies if ANY of these are true:
- `location` contains "Mexico", "México", "MX", "CDMX", "Guadalajara", "Monterrey", "Jalisco", etc.
- `location` contains "Remote" AND job tags or description mention LATAM/Mexico/CST/MST timezone
- `work_type` is "remote" AND company is known to hire in Mexico (maintain a company allowlist)

## Scraper conventions

Each scraper in `packages/scrapers/` must:
- Extend `BaseScraper` with `async def fetch() -> list[Job]`
- Handle pagination internally
- Respect rate limits (configurable per source, default 1 req/s)
- Log fetch count, skip count, error count via structured logging
- Never raise uncaught exceptions — log and return partial results

## Database tables (Supabase / Postgres)

```sql
-- jobs
id uuid primary key default gen_random_uuid()
external_id text not null
fingerprint text not null unique
title text not null
company text not null
company_slug text not null
location text
country_code text
work_type text check (work_type in ('remote','hybrid','onsite'))
salary_min int
salary_max int
currency text
description text
tags text[]
source text not null
source_url text not null
apply_url text
posted_at timestamptz
scraped_at timestamptz not null default now()
is_active boolean not null default true

-- saved_searches (for logged-in users)
id uuid primary key
user_id uuid references auth.users
query text
filters jsonb
notify_email boolean default false
notify_telegram boolean default false
created_at timestamptz default now()

-- bookmarks
user_id uuid references auth.users
job_id uuid references jobs
created_at timestamptz default now()
primary key (user_id, job_id)
```

## Frontend pages

- `/` — search + filter dashboard (main page)
- `/jobs/[id]` — job detail with apply button
- `/saved` — user's saved searches and bookmarks (auth required)
- `/api/jobs` — paginated job list endpoint (Next.js route handler or proxied to FastAPI)

## Key UI filters

- Keyword / role search (full-text)
- Work type: Remote / Hybrid / Onsite
- Location: Mexico city dropdown + "anywhere in Mexico"
- Source: multi-select (Greenhouse, Lever, Workday, etc.)
- Posted: Last 24h / Last 7 days / Last 30 days
- Salary range (optional, many jobs don't list it)

## Build order (phases)

### Phase 1 — data foundation
1. Supabase project + SQL migrations
2. `packages/shared/schema.py` — Job dataclass + fingerprint logic
3. `packages/scrapers/base.py` — BaseScraper
4. Scrapers: Greenhouse → Lever → Ashby (all public API, easiest)
5. `workers/collector.py` — runs all scrapers on a schedule, writes to DB

### Phase 2 — basic web UI
6. Next.js app scaffold with Tailwind
7. `/api/jobs` route — paginated, filterable
8. Job list + search/filter UI
9. Job detail page

### Phase 3 — harder sources
10. Workday scraper (Playwright)
11. LinkedIn RSS + Indeed RSS
12. Wellfound + Himalayas

### Phase 4 — user features
13. Supabase auth (email + Google)
14. Saved searches + bookmarks
15. Email alerts (Resend)

## Environment variables needed

```
SUPABASE_URL=
SUPABASE_SERVICE_KEY=
REDIS_URL=
PLAYWRIGHT_HEADLESS=true
LOG_LEVEL=INFO
```

## Notes

- The existing ATS scanner has working Greenhouse, Lever, and Ashby adapters — reference those for the scraper implementations here
- Prioritize correctness of dedup and normalization over scraping volume early on
- Workday scraping: target `myworkdayjobs.com` subdomains; use Playwright with realistic user-agent and random delays (1–3s between requests)
- All timestamps in UTC; display in CST for Mexican users

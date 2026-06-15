-- Local dev shim: creates the auth schema/table so this file works against plain
-- Postgres AND Supabase (Supabase already has auth.users, IF NOT EXISTS is a no-op).
CREATE SCHEMA IF NOT EXISTS auth;
CREATE TABLE IF NOT EXISTS auth.users (
    id uuid primary key default gen_random_uuid()
);

-- Extensions
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================
-- jobs
-- ============================================================
CREATE TABLE IF NOT EXISTS jobs (
    id           uuid primary key default gen_random_uuid(),
    external_id  text not null,
    fingerprint  text not null unique,
    title        text not null,
    company      text not null,
    company_slug text not null,
    location     text,
    country_code text,
    work_type    text check (work_type in ('remote', 'hybrid', 'onsite')),
    salary_min   int,
    salary_max   int,
    currency     text,
    description  text,
    tags         text[],
    source       text not null,
    source_url   text not null,
    apply_url    text,
    posted_at    timestamptz,
    scraped_at   timestamptz not null default now(),
    is_active    boolean not null default true
);

CREATE INDEX IF NOT EXISTS jobs_title_company_trgm
    ON jobs USING gin ((title || ' ' || company) gin_trgm_ops);

CREATE INDEX IF NOT EXISTS jobs_work_type_idx    ON jobs (work_type);
CREATE INDEX IF NOT EXISTS jobs_country_code_idx ON jobs (country_code);
CREATE INDEX IF NOT EXISTS jobs_source_idx       ON jobs (source);
CREATE INDEX IF NOT EXISTS jobs_posted_at_idx    ON jobs (posted_at desc);
CREATE INDEX IF NOT EXISTS jobs_is_active_idx    ON jobs (is_active) WHERE is_active = true;

-- ============================================================
-- saved_searches
-- ============================================================
CREATE TABLE IF NOT EXISTS saved_searches (
    id              uuid primary key default gen_random_uuid(),
    user_id         uuid references auth.users on delete cascade,
    query           text,
    filters         jsonb,
    notify_email    boolean default false,
    notify_telegram boolean default false,
    created_at      timestamptz default now()
);

CREATE INDEX IF NOT EXISTS saved_searches_user_id_idx ON saved_searches (user_id);

-- ============================================================
-- bookmarks
-- ============================================================
CREATE TABLE IF NOT EXISTS bookmarks (
    user_id    uuid references auth.users on delete cascade,
    job_id     uuid references jobs on delete cascade,
    created_at timestamptz default now(),
    primary key (user_id, job_id)
);

CREATE INDEX IF NOT EXISTS bookmarks_user_id_idx ON bookmarks (user_id);

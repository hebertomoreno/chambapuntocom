"""
Collector worker — runs all scrapers and writes results to local Postgres.

Usage:
    python workers/collector.py

Environment variables:
    DATABASE_URL   postgresql://chamba:chamba@localhost:5432/chamba
"""

from __future__ import annotations

import asyncio
import os
import sys

import asyncpg
import structlog

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

from packages.scrapers.ashby import AshbyScraper
from packages.scrapers.greenhouse import GreenhouseScraper
from packages.scrapers.howdy import HowdyScraper
from packages.scrapers.lever import LeverScraper
from packages.scrapers.teamtailor import TeamtailorScraper
from packages.scrapers.workday import WorkdayScraper
from packages.shared.schema import Job

structlog.configure(
    processors=[
        structlog.processors.TimeStamper(fmt="iso"),
        structlog.dev.ConsoleRenderer(),
    ]
)
log = structlog.get_logger()

DATABASE_URL = os.getenv("DATABASE_URL", "postgresql://chamba:chamba@localhost:5432/chamba")

UPSERT_SQL = """
INSERT INTO jobs (
    external_id, fingerprint, title, company, company_slug,
    location, country_code, work_type,
    salary_min, salary_max, currency,
    description, tags, source, source_url, apply_url,
    posted_at, scraped_at, is_active
) VALUES (
    $1, $2, $3, $4, $5,
    $6, $7, $8,
    $9, $10, $11,
    $12, $13, $14, $15, $16,
    $17, $18, $19
)
ON CONFLICT (fingerprint) DO UPDATE SET
    scraped_at = EXCLUDED.scraped_at,
    is_active  = EXCLUDED.is_active,
    title      = EXCLUDED.title,
    location   = EXCLUDED.location,
    apply_url  = EXCLUDED.apply_url
"""


async def upsert_jobs(conn: asyncpg.Connection, jobs: list[Job]) -> tuple[int, int]:
    inserted = updated = 0
    for job in jobs:
        try:
            result = await conn.execute(
                UPSERT_SQL,
                job.external_id, job.fingerprint, job.title, job.company, job.company_slug,
                job.location, job.country_code, job.work_type,
                job.salary_min, job.salary_max, job.currency,
                job.description, job.tags, job.source, job.source_url, job.apply_url,
                job.posted_at, job.scraped_at, job.is_active,
            )
            # asyncpg returns "INSERT 0 1" or "UPDATE 1"
            if "INSERT" in result:
                inserted += 1
            else:
                updated += 1
        except Exception as exc:
            log.error("upsert_error", fingerprint=job.fingerprint, error=str(exc))
    return inserted, updated


async def run_all_scrapers() -> list[Job]:
    all_jobs: list[Job] = []
    scrapers = [
        GreenhouseScraper(),
        LeverScraper(),
        AshbyScraper(),
        HowdyScraper(),
        WorkdayScraper(),
        TeamtailorScraper(),
    ]
    for scraper in scrapers:
        async with scraper:
            try:
                jobs = await scraper.fetch()
                log.info("scraper_done", source=scraper.source, count=len(jobs))
                all_jobs.extend(jobs)
            except Exception as exc:
                log.error("scraper_failed", source=scraper.source, error=str(exc))
    return all_jobs


async def main() -> None:
    log.info("collector_start", db=DATABASE_URL.split("@")[-1])

    jobs = await run_all_scrapers()
    log.info("all_scrapers_done", total=len(jobs))

    conn = await asyncpg.connect(DATABASE_URL)
    try:
        inserted, updated = await upsert_jobs(conn, jobs)
        log.info("db_write_done", inserted=inserted, updated=updated)
    finally:
        await conn.close()

    log.info("collector_done", total=len(jobs))


if __name__ == "__main__":
    asyncio.run(main())

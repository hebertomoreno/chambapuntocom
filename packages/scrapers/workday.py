"""
Workday scraper — uses the semi-public Workday JSON API.

No Playwright needed: we POST to /wday/cxs/{tenant}/{board}/jobs
after grabbing the CSRF cookie from an initial GET.
"""

from __future__ import annotations

import asyncio
import re
from datetime import datetime, timedelta, timezone

from packages.scrapers.base import BaseScraper
from packages.shared.schema import Job

# Each entry maps to one Workday career board.
WORKDAY_CONFIGS: list[dict] = [
    {
        "company":      "Zillow",
        "company_slug": "zillow",
        "tenant":       "zillow",
        "instance":     "wd5",
        "board":        "Zillow_Group_External",
    },
]


def _parse_posted_at(text: str) -> datetime | None:
    """Convert Workday relative strings like 'Posted 5 Days Ago' → datetime."""
    now = datetime.now(timezone.utc)
    if not text:
        return None
    lo = text.lower()
    if "today" in lo:
        return now
    m = re.search(r"(\d+)\+?\s+day", lo)
    if m:
        return now - timedelta(days=int(m.group(1)))
    m = re.search(r"(\d+)\+?\s+month", lo)
    if m:
        return now - timedelta(days=int(m.group(1)) * 30)
    return None


MEXICO_KEYWORDS = ("mexico", "méxico", "cdmx", "guadalajara", "monterrey", "jalisco")


def _qualify(posting: dict) -> bool:
    loc = posting.get("locationsText", "").lower()
    return any(k in loc for k in MEXICO_KEYWORDS)


def _work_type(loc: str) -> str:
    lo = loc.lower()
    if "hybrid" in lo:
        return "hybrid"
    if "remote" in lo:
        return "remote"
    return "onsite"


def _country_code(loc: str) -> str:
    lo = loc.lower()
    if any(k in lo for k in ("mexico", "méxico", "cdmx", "guadalajara", "monterrey")):
        return "MX"
    if "remote" in lo:
        return "REMOTE"
    return "US"


def _strip_board(external_path: str, board: str) -> str:
    """Turn '/Zillow_Group_External/job/...' into '/job/...'"""
    prefix = f"/{board}"
    if external_path.startswith(prefix):
        return external_path[len(prefix):]
    return external_path


class WorkdayScraper(BaseScraper):
    source = "workday"
    rate_limit = 1.5

    async def fetch(self) -> list[Job]:
        all_jobs: list[Job] = []
        for cfg in WORKDAY_CONFIGS:
            try:
                jobs = await self._fetch_board(cfg)
                self.log.info("workday_board_done", company=cfg["company"], kept=len(jobs))
                all_jobs.extend(jobs)
            except Exception as exc:
                self.log.error("workday_board_error", company=cfg["company"], error=str(exc))
        return all_jobs

    async def _fetch_board(self, cfg: dict) -> list[Job]:
        base     = f"https://{cfg['tenant']}.{cfg['instance']}.myworkdayjobs.com"
        api_base = f"{base}/wday/cxs/{cfg['tenant']}/{cfg['board']}"

        # GET the board page to acquire the CSRF cookie.
        await self.get(f"{base}/{cfg['board']}")
        csrf = self.client.cookies.get("CALYPSO_CSRF_TOKEN", "")
        headers = {
            "Content-Type": "application/json",
            "Accept":       "application/json",
            "X-Calypso-CSRF-Token": csrf,
        }

        # Paginate the job listing.
        postings: list[dict] = []
        limit, offset = 20, 0
        while True:
            await asyncio.sleep(self.rate_limit)
            resp = await self.client.post(
                f"{api_base}/jobs",
                json={"appliedFacets": {}, "limit": limit, "offset": offset, "searchText": ""},
                headers=headers,
            )
            resp.raise_for_status()
            data = resp.json()
            batch = data.get("jobPostings", [])
            postings.extend(batch)
            offset += limit
            if offset >= data.get("total", 0) or not batch:
                break

        qualifying = [p for p in postings if _qualify(p)]
        self.log.info(
            "workday_filter",
            company=cfg["company"],
            total=len(postings),
            qualifying=len(qualifying),
        )

        # Fetch job details concurrently (max 5 at a time).
        sem = asyncio.Semaphore(5)

        async def fetch_detail(posting: dict) -> Job:
            async with sem:
                ext  = posting.get("externalPath", "")
                rel  = _strip_board(ext, cfg["board"])
                url  = f"{api_base}/jobs{rel}/details"
                desc = "\n".join(posting.get("bulletFields") or [])
                try:
                    await asyncio.sleep(self.rate_limit)
                    r = await self.client.post(url, json={}, headers=headers)
                    if r.is_success:
                        info = r.json().get("jobPostingInfo", {})
                        desc = info.get("jobDescription", {}).get("content", "") or desc
                except Exception as exc:
                    self.log.warning("workday_detail_error", title=posting.get("title"), error=str(exc))
                return _normalize(posting, desc, cfg, base)

        results = await asyncio.gather(
            *[fetch_detail(p) for p in qualifying],
            return_exceptions=True,
        )
        return [r for r in results if isinstance(r, Job)]


def _normalize(posting: dict, description: str, cfg: dict, base: str) -> Job:
    now      = datetime.now(timezone.utc)
    title    = posting.get("title", "")
    location = posting.get("locationsText", "")
    ext_path = posting.get("externalPath", "")
    job_url  = f"{base}{ext_path}"

    return Job(
        external_id  = posting.get("jobReqId") or ext_path,
        title        = title,
        company      = cfg["company"],
        company_slug = cfg["company_slug"],
        location     = location,
        country_code = _country_code(location),
        work_type    = _work_type(location),
        salary_min   = None,
        salary_max   = None,
        currency     = None,
        description  = description,
        tags         = [],
        source       = "workday",
        source_url   = job_url,
        apply_url    = job_url,
        posted_at    = _parse_posted_at(posting.get("postedOn", "")),
        scraped_at   = now,
        is_active    = True,
    )

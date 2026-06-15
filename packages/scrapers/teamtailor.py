"""
Teamtailor scraper — uses the public JSON Feed (jsonfeed v1) exposed at /jobs.json.
No auth required. Filters to jobs with at least one MX location.
"""

from __future__ import annotations

from datetime import datetime, timezone

from packages.scrapers.base import BaseScraper
from packages.shared.schema import Job

TEAMTAILOR_BOARDS: list[dict] = [
    {
        "company":      "Valcea",
        "company_slug": "valcea",
        "base_url":     "https://valcetalentsolutions.na.teamtailor.com",
    },
]


def _extract_mx_locations(job_location: list | dict | None) -> list[dict]:
    if not job_location:
        return []
    if isinstance(job_location, dict):
        job_location = [job_location]
    return [
        loc for loc in job_location
        if loc.get("address", {}).get("addressCountry") == "MX"
    ]


def _location_text(mx_locs: list[dict]) -> str:
    parts: list[str] = []
    for loc in mx_locs:
        addr = loc.get("address", {})
        city = addr.get("addressLocality") or addr.get("addressRegion") or ""
        if city and city not in parts:
            parts.append(city)
    return ", ".join(parts) if parts else "Mexico"


def _work_type(title: str, html: str) -> str:
    combined = (title + " " + html).lower()
    if "hybrid" in combined or "híbrido" in combined:
        return "hybrid"
    if "remote" in combined or "remoto" in combined:
        return "remote"
    return "onsite"


class TeamtailorScraper(BaseScraper):
    source = "teamtailor"

    async def fetch(self) -> list[Job]:
        all_jobs: list[Job] = []
        for cfg in TEAMTAILOR_BOARDS:
            try:
                jobs = await self._fetch_board(cfg)
                self.log.info("teamtailor_board_done", company=cfg["company"], kept=len(jobs))
                all_jobs.extend(jobs)
            except Exception as exc:
                self.log.error("teamtailor_board_error", company=cfg["company"], error=str(exc))
        return all_jobs

    async def _fetch_board(self, cfg: dict) -> list[Job]:
        jobs: list[Job] = []
        url: str | None = f"{cfg['base_url']}/jobs.json?per_page=100"

        while url:
            resp = await self.get(url)
            data = resp.json()
            for item in data.get("items", []):
                job = _normalize(item, cfg)
                if job:
                    jobs.append(job)
            url = data.get("next_url")

        return jobs


def _normalize(item: dict, cfg: dict) -> Job | None:
    jp = item.get("_jobposting", {})
    mx_locs = _extract_mx_locations(jp.get("jobLocation"))
    if not mx_locs:
        return None

    title       = item.get("title", "").strip()
    html        = item.get("content_html", "")
    job_url     = item.get("url", "")
    external_id = str(item.get("id", job_url))
    location    = _location_text(mx_locs)

    posted_at: datetime | None = None
    date_str = item.get("date_published", "")
    if date_str:
        try:
            posted_at = datetime.fromisoformat(date_str).astimezone(timezone.utc)
        except ValueError:
            pass

    return Job(
        external_id  = external_id,
        title        = title,
        company      = cfg["company"],
        company_slug = cfg["company_slug"],
        location     = location,
        country_code = "MX",
        work_type    = _work_type(title, html),
        salary_min   = None,
        salary_max   = None,
        currency     = None,
        description  = html,
        tags         = [],
        source       = "teamtailor",
        source_url   = job_url,
        apply_url    = job_url,
        posted_at    = posted_at,
        scraped_at   = datetime.now(timezone.utc),
        is_active    = True,
    )

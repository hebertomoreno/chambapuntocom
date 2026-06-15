from __future__ import annotations

from datetime import datetime, timezone

import structlog
from slugify import slugify

from packages.scrapers.base import BaseScraper
from packages.shared.schema import Job

logger = structlog.get_logger()

# Companies whose boards to crawl
COMPANIES = [
    "backbase",
    "kavak",
    "clip",
    "bitso",
    "konfio",
    "wizeline",
]

MEXICO_KEYWORDS = {
    "mexico", "méxico", "mx", "cdmx", "guadalajara",
    "monterrey", "jalisco", "nuevo leon", "nuevo león",
}

LATAM_KEYWORDS = {"latam", "latin america", "cst", "mst", "remote"}

BASE_URL = "https://boards-api.greenhouse.io/v1/boards/{company}/jobs?content=true"


def _qualifies(job: dict) -> bool:
    """Return True if job is likely Mexico-remote or Mexico-onsite."""
    location = (job.get("location", {}).get("name") or "").lower()
    if any(kw in location for kw in MEXICO_KEYWORDS):
        return True
    if "remote" in location:
        # Accept remote roles that mention LATAM/Mexico in description or metadata
        description = (job.get("content") or "").lower()
        if any(kw in description for kw in LATAM_KEYWORDS | MEXICO_KEYWORDS):
            return True
    return False


def _parse_work_type(location_name: str, description: str) -> str:
    loc = location_name.lower()
    desc = description.lower()
    if "hybrid" in loc or "hybrid" in desc:
        return "hybrid"
    if "remote" in loc or "remote" in desc:
        return "remote"
    return "onsite"


def _parse_tags(job: dict) -> list[str]:
    tags: list[str] = []
    for dept in job.get("departments", []):
        name = dept.get("name", "").strip()
        if name:
            tags.append(name.lower())
    for office in job.get("offices", []):
        name = office.get("name", "").strip()
        if name:
            tags.append(name.lower())
    return list(dict.fromkeys(tags))  # deduplicate, preserve order


class GreenhouseScraper(BaseScraper):
    source = "greenhouse"

    def __init__(self, companies: list[str] = COMPANIES) -> None:
        super().__init__()
        self.companies = companies

    async def fetch(self) -> list[Job]:
        all_jobs: list[Job] = []
        fetch_count = skip_count = error_count = 0

        for company in self.companies:
            try:
                url = BASE_URL.format(company=company)
                resp = await self.get(url)
                data = resp.json()
                raw_jobs = data.get("jobs", [])
                fetch_count += len(raw_jobs)

                for raw in raw_jobs:
                    if not _qualifies(raw):
                        skip_count += 1
                        continue
                    job = _normalize(raw, company)
                    all_jobs.append(job)

                self.log.info(
                    "greenhouse_company_done",
                    company=company,
                    fetched=len(raw_jobs),
                    kept=len([j for j in all_jobs if j.company_slug == slugify(company)]),
                )
            except Exception as exc:
                error_count += 1
                self.log.error("greenhouse_fetch_error", company=company, error=str(exc))

        self.log.info(
            "greenhouse_done",
            total_fetched=fetch_count,
            total_skipped=skip_count,
            total_errors=error_count,
            total_kept=len(all_jobs),
        )
        return all_jobs


def _normalize(raw: dict, company: str) -> Job:
    now = datetime.now(timezone.utc)
    location_name: str = raw.get("location", {}).get("name") or ""
    description: str = raw.get("content") or ""
    title: str = raw.get("title") or ""
    job_id = str(raw.get("id", ""))
    absolute_url: str = raw.get("absolute_url") or ""

    updated_at_str = raw.get("updated_at")
    posted_at: datetime | None = None
    if updated_at_str:
        try:
            posted_at = datetime.fromisoformat(updated_at_str.replace("Z", "+00:00"))
        except ValueError:
            pass

    country_code = _infer_country_code(location_name)
    work_type = _parse_work_type(location_name, description)

    return Job(
        external_id=job_id,
        title=title,
        company=company.capitalize(),
        company_slug=slugify(company),
        location=location_name,
        country_code=country_code,
        work_type=work_type,
        description=description,
        tags=_parse_tags(raw),
        source="greenhouse",
        source_url=absolute_url,
        apply_url=absolute_url,
        posted_at=posted_at,
        scraped_at=now,
    )


def _infer_country_code(location: str) -> str:
    loc = location.lower()
    if any(kw in loc for kw in ("mexico", "méxico", "cdmx", "guadalajara", "monterrey", "jalisco")):
        return "MX"
    if "remote" in loc:
        return "REMOTE"
    return "UNKNOWN"

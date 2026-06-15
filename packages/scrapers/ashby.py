from __future__ import annotations

from datetime import datetime, timezone

from slugify import slugify

from packages.scrapers.base import BaseScraper
from packages.shared.schema import Job

COMPANIES = [
    "kavak",
    "clip",
    "bitso",
    "konfio",
    "backbase",
]

MEXICO_KEYWORDS = {
    "mexico", "méxico", "mx", "cdmx", "guadalajara",
    "monterrey", "jalisco", "nuevo leon", "nuevo león",
}

LATAM_KEYWORDS = {"latam", "latin america", "cst", "mst"}

BASE_URL = "https://api.ashbyhq.com/posting-api/job-board/{company}"


def _qualifies(job: dict) -> bool:
    location: str = (job.get("location") or "").lower()
    employment_type: str = (job.get("employmentType") or "").lower()
    description: str = (job.get("descriptionHtml") or "").lower()

    if any(kw in location for kw in MEXICO_KEYWORDS):
        return True
    if "remote" in location or "remote" in employment_type:
        if any(kw in description for kw in LATAM_KEYWORDS | MEXICO_KEYWORDS):
            return True
    return False


def _parse_work_type(job: dict) -> str:
    location: str = (job.get("location") or "").lower()
    employment_type: str = (job.get("employmentType") or "").lower()
    if "hybrid" in location or "hybrid" in employment_type:
        return "hybrid"
    if "remote" in location or "remote" in employment_type:
        return "remote"
    return "onsite"


class AshbyScraper(BaseScraper):
    source = "ashby"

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
                raw_jobs: list[dict] = data.get("jobs", [])
                fetch_count += len(raw_jobs)

                for raw in raw_jobs:
                    if not _qualifies(raw):
                        skip_count += 1
                        continue
                    all_jobs.append(_normalize(raw, company))

                self.log.info("ashby_company_done", company=company, fetched=len(raw_jobs))
            except Exception as exc:
                error_count += 1
                self.log.error("ashby_fetch_error", company=company, error=str(exc))

        self.log.info(
            "ashby_done",
            total_fetched=fetch_count,
            total_skipped=skip_count,
            total_errors=error_count,
            total_kept=len(all_jobs),
        )
        return all_jobs


def _normalize(raw: dict, company: str) -> Job:
    now = datetime.now(timezone.utc)
    location: str = raw.get("location") or ""

    published_at_str = raw.get("publishedAt")
    posted_at: datetime | None = None
    if published_at_str:
        try:
            posted_at = datetime.fromisoformat(published_at_str.replace("Z", "+00:00"))
        except ValueError:
            pass

    job_url: str = raw.get("jobUrl") or raw.get("applyUrl") or ""
    apply_url: str = raw.get("applyUrl") or job_url

    department: str = raw.get("department") or ""
    tags: list[str] = [department.lower()] if department else []

    return Job(
        external_id=raw.get("id") or "",
        title=raw.get("title") or "",
        company=company.capitalize(),
        company_slug=slugify(company),
        location=location,
        country_code=_infer_country_code(location),
        work_type=_parse_work_type(raw),
        description=raw.get("descriptionHtml") or "",
        tags=tags,
        source="ashby",
        source_url=job_url,
        apply_url=apply_url,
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

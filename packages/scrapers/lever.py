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
]

MEXICO_KEYWORDS = {
    "mexico", "méxico", "mx", "cdmx", "guadalajara",
    "monterrey", "jalisco", "nuevo leon", "nuevo león",
}

LATAM_KEYWORDS = {"latam", "latin america", "cst", "mst"}

BASE_URL = "https://api.lever.co/v0/postings/{company}?mode=json"


def _qualifies(posting: dict) -> bool:
    categories = posting.get("categories", {})
    location: str = (categories.get("location") or "").lower()
    commitment: str = (categories.get("commitment") or "").lower()
    text: str = (posting.get("text") or "").lower()
    description_body: str = ""
    for block in posting.get("descriptionBody", {}).get("content", []):
        for item in block.get("content", []):
            description_body += (item.get("text") or "") + " "
    full_text = (text + " " + description_body).lower()

    if any(kw in location for kw in MEXICO_KEYWORDS):
        return True
    if "remote" in location or "remote" in commitment:
        if any(kw in full_text for kw in LATAM_KEYWORDS | MEXICO_KEYWORDS):
            return True
    return False


def _parse_work_type(posting: dict) -> str:
    commitment: str = (posting.get("categories", {}).get("commitment") or "").lower()
    location: str = (posting.get("categories", {}).get("location") or "").lower()
    if "hybrid" in commitment or "hybrid" in location:
        return "hybrid"
    if "remote" in commitment or "remote" in location:
        return "remote"
    return "onsite"


class LeverScraper(BaseScraper):
    source = "lever"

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
                raw_jobs: list[dict] = resp.json()
                fetch_count += len(raw_jobs)

                for raw in raw_jobs:
                    if not _qualifies(raw):
                        skip_count += 1
                        continue
                    all_jobs.append(_normalize(raw, company))

                self.log.info("lever_company_done", company=company, fetched=len(raw_jobs))
            except Exception as exc:
                error_count += 1
                self.log.error("lever_fetch_error", company=company, error=str(exc))

        self.log.info(
            "lever_done",
            total_fetched=fetch_count,
            total_skipped=skip_count,
            total_errors=error_count,
            total_kept=len(all_jobs),
        )
        return all_jobs


def _normalize(raw: dict, company: str) -> Job:
    now = datetime.now(timezone.utc)
    categories = raw.get("categories", {})
    location: str = categories.get("location") or ""
    team: str = categories.get("team") or ""

    created_at = raw.get("createdAt")
    posted_at: datetime | None = None
    if created_at:
        try:
            posted_at = datetime.fromtimestamp(created_at / 1000, tz=timezone.utc)
        except (ValueError, TypeError):
            pass

    # Build description from lists field
    description_parts: list[str] = []
    for lst in raw.get("lists", []):
        description_parts.append(f"<h3>{lst.get('text', '')}</h3>")
        description_parts.append(lst.get("content", ""))
    description = "\n".join(description_parts) or raw.get("descriptionPlain") or ""

    posting_url: str = raw.get("hostedUrl") or raw.get("applyUrl") or ""
    apply_url: str = raw.get("applyUrl") or posting_url

    tags: list[str] = [t for t in [team.lower()] if t]

    return Job(
        external_id=raw.get("id") or "",
        title=raw.get("text") or "",
        company=company.capitalize(),
        company_slug=slugify(company),
        location=location,
        country_code=_infer_country_code(location),
        work_type=_parse_work_type(raw),
        description=description,
        tags=tags,
        source="lever",
        source_url=posting_url,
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

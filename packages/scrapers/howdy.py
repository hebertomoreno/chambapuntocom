from __future__ import annotations

import asyncio
import html as htmllib
import re
from datetime import datetime, timezone

from slugify import slugify

from packages.scrapers.base import BaseScraper
from packages.shared.schema import Job

BASE_URL = "https://www.howdylatam.com"
CAREERS_URL = f"{BASE_URL}/careers"
CONCURRENCY = 5

# Salesforce ID pattern at end of slug
_SF_ID_RE = re.compile(r"(a[0-9a-z]{17})$")
_META_DESC_RE = re.compile(
    r'<meta name="description" content="([^"]+)"', re.IGNORECASE
)
_H1_RE = re.compile(r"<h1[^>]*>(.*?)</h1>", re.IGNORECASE | re.DOTALL)
_SLUG_RE = re.compile(r'href="(/careers/[a-z0-9][^"?#]+)"')

# Locations that are definitively NOT Mexico — skip these
_NON_MEXICO_RE = re.compile(
    r"\b(buenos\s*aires|argentina|\bAR\b|bogot[aá]|colombia|lima|peru|peru|santiago|chile)\b",
    re.IGNORECASE,
)
_MEXICO_RE = re.compile(
    r"\b(mexico|méxico|cdmx|guadalajara|monterrey|jalisco|mx)\b", re.IGNORECASE
)


def _extract_slugs(html: str) -> list[str]:
    seen: set[str] = set()
    slugs: list[str] = []
    for path in _SLUG_RE.findall(html):
        # Drop paths that are not actual job listings (e.g. /careers itself)
        if path == "/careers" or path.endswith("/careers/"):
            continue
        slug = path.removeprefix("/careers/")
        if slug not in seen:
            seen.add(slug)
            slugs.append(slug)
    return slugs


def _parse_work_type(meta: str) -> str:
    m = meta.lower()
    if "hybrid" in m:
        return "hybrid"
    if "remote" in m:
        return "remote"
    return "onsite"


def _parse_seniority(meta: str) -> str | None:
    m = re.search(r"(junior|mid level|mid-level|senior|staff|lead|principal)", meta, re.I)
    return m.group(1).lower() if m else None


def _parse_description(raw_html: str, title: str) -> str:
    """Extract the job body text from the SSR HTML."""
    # Drop scripts and styles
    cleaned = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", raw_html, flags=re.DOTALL)
    # Replace block tags with newlines to preserve structure
    cleaned = re.sub(r"</?(p|li|h[1-6]|div|br|section)[^>]*>", "\n", cleaned, flags=re.I)
    cleaned = re.sub(r"<[^>]+>", "", cleaned)
    cleaned = htmllib.unescape(cleaned)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    cleaned = re.sub(r"[ \t]+", " ", cleaned)

    # Trim everything before the job title and after the footer marker
    start = cleaned.lower().find(title.lower()[:30])
    if start != -1:
        cleaned = cleaned[start:]
    footer_markers = ["our community", "for companies", "copyright", "privacy policy"]
    for marker in footer_markers:
        idx = cleaned.lower().rfind(marker)
        if idx > 200:
            cleaned = cleaned[:idx]
            break

    return cleaned.strip()


def _infer_location(title: str, work_type: str) -> tuple[str, str]:
    """Return (location_string, country_code)."""
    # Extract parenthetical location from title: "Foo Bar (CDMX - Mex)"
    parens = re.search(r"\(([^)]+)\)", title)
    if parens:
        loc = parens.group(1).strip()
        if _MEXICO_RE.search(loc):
            return loc, "MX"
        if _NON_MEXICO_RE.search(loc):
            return loc, "UNKNOWN"
    if work_type == "remote":
        return "Remote — LATAM", "REMOTE"
    return "", "UNKNOWN"


def _qualifies(title: str, work_type: str, location: str) -> bool:
    # Exclude explicitly non-Mexico locations
    combined = f"{title} {location}"
    if _NON_MEXICO_RE.search(combined):
        return False
    if _MEXICO_RE.search(combined):
        return True
    # Remote roles on a LATAM platform implicitly include Mexico
    if work_type == "remote":
        return True
    return False


class HowdyScraper(BaseScraper):
    source = "howdy"
    rate_limit = 0.0  # semaphore handles concurrency instead

    async def fetch(self) -> list[Job]:
        resp = await self.get(CAREERS_URL)
        slugs = _extract_slugs(resp.text)
        self.log.info("howdy_list_fetched", total_slugs=len(slugs))

        sem = asyncio.Semaphore(CONCURRENCY)
        tasks = [self._fetch_job(slug, sem) for slug in slugs]
        results = await asyncio.gather(*tasks)

        jobs = [j for j in results if j is not None]
        kept = len(jobs)
        skipped = len(slugs) - kept
        self.log.info("howdy_done", total_slugs=len(slugs), kept=kept, skipped=skipped)
        return jobs

    async def _fetch_job(self, slug: str, sem: asyncio.Semaphore) -> Job | None:
        url = f"{CAREERS_URL}/{slug}"
        try:
            async with sem:
                await asyncio.sleep(0.2)  # gentle throttle within concurrency window
                resp = await self.client.get(
                    url,
                    headers={"User-Agent": "chambapuntocom-bot/0.1"},
                    follow_redirects=True,
                    timeout=15.0,
                )
                resp.raise_for_status()
        except Exception as exc:
            self.log.error("howdy_job_fetch_error", slug=slug, error=str(exc))
            return None

        return _normalize(slug, resp.text)


def _normalize(slug: str, raw_html: str) -> Job | None:
    now = datetime.now(timezone.utc)

    # Title from H1
    h1_match = _H1_RE.search(raw_html)
    if not h1_match:
        return None
    title = htmllib.unescape(re.sub(r"<[^>]+>", "", h1_match.group(1))).strip()

    # Meta description for work type + seniority
    meta_match = _META_DESC_RE.search(raw_html)
    meta = htmllib.unescape(meta_match.group(1)) if meta_match else ""
    work_type = _parse_work_type(meta)
    seniority = _parse_seniority(meta)

    location, country_code = _infer_location(title, work_type)

    if not _qualifies(title, work_type, location):
        return None

    # Salesforce ID as external_id
    sf_match = _SF_ID_RE.search(slug)
    external_id = sf_match.group(1) if sf_match else slug

    description = _parse_description(raw_html, title)
    tags = [seniority] if seniority else []

    url = f"{BASE_URL}/careers/{slug}"
    return Job(
        external_id=external_id,
        title=title,
        company="Howdy",
        company_slug="howdy",
        location=location,
        country_code=country_code,
        work_type=work_type,
        description=description,
        tags=tags,
        source="howdy",
        source_url=url,
        apply_url=url,
        posted_at=None,
        scraped_at=now,
    )

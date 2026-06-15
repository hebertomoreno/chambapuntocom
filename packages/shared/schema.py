from __future__ import annotations

import hashlib
import re
import unicodedata
from dataclasses import dataclass, field
from datetime import datetime


def normalize_title(title: str) -> str:
    """Lowercase, strip accents, collapse whitespace, remove punctuation."""
    title = title.lower()
    # Normalize unicode so accents become combining chars, then strip them
    title = unicodedata.normalize("NFKD", title)
    title = "".join(c for c in title if not unicodedata.combining(c))
    title = re.sub(r"[^\w\s]", "", title)
    title = re.sub(r"\s+", " ", title).strip()
    return title


@dataclass
class Job:
    external_id: str
    title: str
    company: str
    company_slug: str
    location: str
    country_code: str
    work_type: str                  # "remote" | "hybrid" | "onsite"
    description: str
    source: str
    source_url: str
    apply_url: str
    scraped_at: datetime
    id: str = field(default="")            # uuid, populated on DB insert
    salary_min: int | None = None
    salary_max: int | None = None
    currency: str | None = None
    tags: list[str] = field(default_factory=list)
    posted_at: datetime | None = None
    is_active: bool = True
    fingerprint: str = field(default="", init=False)

    def __post_init__(self) -> None:
        self.fingerprint = _compute_fingerprint(self.company_slug, self.title)

    def model_dump(self) -> dict:
        """Serialize to a dict suitable for Supabase upsert."""
        return {
            "external_id": self.external_id,
            "fingerprint": self.fingerprint,
            "title": self.title,
            "company": self.company,
            "company_slug": self.company_slug,
            "location": self.location,
            "country_code": self.country_code,
            "work_type": self.work_type,
            "salary_min": self.salary_min,
            "salary_max": self.salary_max,
            "currency": self.currency,
            "description": self.description,
            "tags": self.tags,
            "source": self.source,
            "source_url": self.source_url,
            "apply_url": self.apply_url,
            "posted_at": self.posted_at.isoformat() if self.posted_at else None,
            "scraped_at": self.scraped_at.isoformat(),
            "is_active": self.is_active,
        }


def _compute_fingerprint(company_slug: str, title: str) -> str:
    raw = f"{company_slug}:{normalize_title(title)}"
    return hashlib.sha256(raw.encode()).hexdigest()

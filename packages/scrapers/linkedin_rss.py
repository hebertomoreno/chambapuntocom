# Placeholder — Phase 3
# LinkedIn RSS feed scraping planned for Phase 3.
from packages.scrapers.base import BaseScraper
from packages.shared.schema import Job


class LinkedInRSSScraper(BaseScraper):
    source = "linkedin_rss"

    async def fetch(self) -> list[Job]:
        raise NotImplementedError("LinkedIn RSS scraper is planned for Phase 3")

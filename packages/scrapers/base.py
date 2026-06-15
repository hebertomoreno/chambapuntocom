from __future__ import annotations

import asyncio
from abc import ABC, abstractmethod

import httpx
import structlog

from packages.shared.schema import Job

logger = structlog.get_logger()

DEFAULT_RATE_LIMIT = 1.0  # seconds between requests


class BaseScraper(ABC):
    source: str = ""
    rate_limit: float = DEFAULT_RATE_LIMIT

    def __init__(self) -> None:
        self._client: httpx.AsyncClient | None = None
        self.log = logger.bind(scraper=self.source)

    async def __aenter__(self) -> "BaseScraper":
        self._client = httpx.AsyncClient(
            timeout=30.0,
            headers={"User-Agent": "chambapuntocom-bot/0.1 (job aggregator)"},
            follow_redirects=True,
        )
        return self

    async def __aexit__(self, *_) -> None:
        if self._client:
            await self._client.aclose()

    @property
    def client(self) -> httpx.AsyncClient:
        if self._client is None:
            raise RuntimeError("Use scraper as an async context manager")
        return self._client

    async def get(self, url: str, **kwargs) -> httpx.Response:
        await asyncio.sleep(self.rate_limit)
        resp = await self.client.get(url, **kwargs)
        resp.raise_for_status()
        return resp

    @abstractmethod
    async def fetch(self) -> list[Job]:
        """Return all qualifying jobs from this source."""
        ...

"""Klien HTTP bersama: koneksi keep-alive dipakai ulang antar-panggilan.

Sebelumnya setiap panggilan Supabase membuka `httpx.AsyncClient` baru, sehingga setiap
query membayar TCP + TLS handshake lintas benua (~3 RTT) sebelum query <10 ms-nya.
Satu klien per event loop menghindari galat "attached to a different loop" (tes, reload).
"""
from __future__ import annotations

import asyncio
import weakref
from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

import httpx

from app.core.request_timing import timed

_LIMITS = httpx.Limits(max_connections=50, max_keepalive_connections=20, keepalive_expiry=60.0)
_clients: "weakref.WeakKeyDictionary[asyncio.AbstractEventLoop, httpx.AsyncClient]" = (
    weakref.WeakKeyDictionary()
)


def shared_async_client() -> httpx.AsyncClient:
    loop = asyncio.get_running_loop()
    client = _clients.get(loop)
    if client is None or client.is_closed:
        client = httpx.AsyncClient(limits=_LIMITS)
        _clients[loop] = client
    return client


async def close_shared_clients() -> None:
    """Tutup klien milik event loop ini (dipanggil saat aplikasi berhenti)."""
    client = _clients.pop(asyncio.get_running_loop(), None)
    if client is not None:
        await client.aclose()


class PooledSession:
    """Antarmuka seperti `httpx.AsyncClient` dengan timeout default per sesi; tidak menutup koneksi."""

    def __init__(self, client: httpx.AsyncClient, timeout: float, label: str):
        self._client = client
        self._timeout = timeout
        self._label = label

    async def _send(self, method: str, *args: Any, **kwargs: Any) -> httpx.Response:
        kwargs.setdefault("timeout", self._timeout)
        with timed(self._label):
            return await getattr(self._client, method)(*args, **kwargs)

    async def request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("request", method, url, **kwargs)

    async def get(self, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("get", url, **kwargs)

    async def head(self, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("head", url, **kwargs)

    async def post(self, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("post", url, **kwargs)

    async def put(self, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("put", url, **kwargs)

    async def patch(self, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("patch", url, **kwargs)

    async def delete(self, url: str, **kwargs: Any) -> httpx.Response:
        return await self._send("delete", url, **kwargs)


@asynccontextmanager
async def pooled_client(timeout: float, label: str = "db") -> AsyncIterator[PooledSession]:
    """Pengganti langsung `async with httpx.AsyncClient(timeout=...)` yang memakai pool bersama."""
    yield PooledSession(shared_async_client(), timeout, label)

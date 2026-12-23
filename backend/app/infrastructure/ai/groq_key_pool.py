"""
MediCore AI — Groq API Key Round-Robin Pool (Infrastructure Layer)
Mengelola rotasi round-robin multi-API-key Groq dengan cooldown otomatis per key saat terkena 429/503.
"""

import asyncio
import threading
import time
from typing import Any, Dict, List, Optional, Sequence, Tuple
import httpx


def parse_groq_api_keys(raw_keys: Optional[str]) -> List[str]:
    """Parse comma/newline-separated Groq API keys, preserving order and deduplicating."""
    if not raw_keys:
        return []
    seen = set()
    keys: List[str] = []
    for part in raw_keys.replace("\n", ",").split(","):
        cleaned = part.strip()
        if cleaned and cleaned not in seen:
            seen.add(cleaned)
            keys.append(cleaned)
    return keys


class GroqKeyPool:
    """Thread-safe round-robin Groq key selector with per-key rate-limit cooldown tracking."""

    def __init__(self, keys: Sequence[str]):
        self._keys: List[str] = [k for k in keys if k]
        self._index: int = 0
        self._cooldown_until: Dict[str, float] = {}
        self._lock = threading.Lock()

    @property
    def keys(self) -> List[str]:
        return list(self._keys)

    def has_available_key(self) -> bool:
        now = time.monotonic()
        with self._lock:
            return any(self._cooldown_until.get(k, 0.0) <= now for k in self._keys)

    def min_remaining_cooldown(self) -> float:
        now = time.monotonic()
        with self._lock:
            if not self._keys:
                return 0.0
            remaining = [max(0.0, self._cooldown_until.get(k, 0.0) - now) for k in self._keys]
            return min(remaining)

    def next_key(self) -> str:
        """Select the next non-cooled key in round-robin order, or earliest-recovering key."""
        if not self._keys:
            raise ValueError("Tidak ada Groq API key yang tersedia.")
        now = time.monotonic()
        with self._lock:
            n = len(self._keys)
            for offset in range(n):
                idx = (self._index + offset) % n
                candidate = self._keys[idx]
                if self._cooldown_until.get(candidate, 0.0) <= now:
                    self._index = (idx + 1) % n
                    return candidate
            # All keys in cooldown: pick the one whose cooldown expires soonest.
            best_idx = min(range(n), key=lambda i: self._cooldown_until.get(self._keys[i], 0.0))
            self._index = (best_idx + 1) % n
            return self._keys[best_idx]

    def mark_rate_limited(self, key: str, retry_after_seconds: float) -> None:
        with self._lock:
            self._cooldown_until[key] = time.monotonic() + max(1.0, retry_after_seconds)


_POOLS_LOCK = threading.Lock()
_POOLS: Dict[Tuple[str, ...], GroqKeyPool] = {}


def get_groq_key_pool(keys: Sequence[str]) -> GroqKeyPool:
    cache_key = tuple(k for k in keys if k)
    with _POOLS_LOCK:
        pool = _POOLS.get(cache_key)
        if pool is None:
            pool = GroqKeyPool(cache_key)
            _POOLS[cache_key] = pool
        return pool


def _parse_retry_after(res: httpx.Response) -> float:
    raw = res.headers.get("Retry-After")
    if not raw:
        return 15.0
    try:
        return max(1.0, float(raw))
    except ValueError:
        return 15.0


def _stored_pool():
    """Pool bersama bila tabel ``ai_provider_keys`` punya kunci Groq; selain itu None (jalur env lama)."""
    from app.infrastructure.ai.ai_keys import get_ai_key_pool  # lazy: ai_keys mengimpor modul ini

    pool = get_ai_key_pool()
    return pool if pool.has_stored_keys("groq") else None


async def _post_via_shared_pool(pool, endpoint: str, payload: Dict[str, Any], timeout: float) -> Dict[str, Any]:
    from app.infrastructure.ai.ai_rotation import run_async

    async with httpx.AsyncClient(timeout=timeout) as client:
        async def attempt(key: str) -> httpx.Response:
            return await client.post(
                endpoint,
                headers={"Authorization": f"Bearer {key}", "Content-Type": "application/json",
                         "User-Agent": "HEALTY-AI/1.0"},
                json=payload,
            )

        res = await run_async(pool, "groq", attempt)
    res.raise_for_status()
    return res.json()


def _post_via_shared_pool_sync(pool, endpoint: str, payload: Dict[str, Any], timeout: float) -> Dict[str, Any]:
    import json as _json
    import urllib.request as _urllib_request

    from app.infrastructure.ai.ai_rotation import run_sync

    body = _json.dumps(payload).encode("utf-8")

    def attempt(key: str) -> Dict[str, Any]:
        req = _urllib_request.Request(
            endpoint, data=body, method="POST",
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}",
                     "User-Agent": "HEALTY-Clinical/1.0"},
        )
        with _urllib_request.urlopen(req, timeout=timeout) as resp:
            return _json.loads(resp.read().decode("utf-8"))

    return run_sync(pool, "groq", attempt)


async def post_groq_json_with_round_robin(
    endpoint: str,
    payload: Dict[str, Any],
    api_keys: Sequence[str],
    timeout: float = 35.0,
) -> Dict[str, Any]:
    """Send async POST JSON request to Groq rotating across keys on 429/503."""
    shared = _stored_pool()
    if shared is not None:
        return await _post_via_shared_pool(shared, endpoint, payload, timeout)
    pool = get_groq_key_pool(api_keys)
    max_attempts = max(len(pool.keys) * 2, 3)
    async with httpx.AsyncClient(timeout=timeout) as client:
        for attempt in range(max_attempts):
            key = pool.next_key()
            res = await client.post(
                endpoint,
                headers={
                    "Authorization": f"Bearer {key}",
                    "Content-Type": "application/json",
                    "User-Agent": "HEALTY-AI/1.0",
                },
                json=payload,
            )
            if res.status_code in {429, 503} and attempt < max_attempts - 1:
                retry_after = _parse_retry_after(res)
                pool.mark_rate_limited(key, retry_after)
                if pool.has_available_key():
                    # Immediately rotate to the next non-cooled key without waiting.
                    continue
                min_wait = pool.min_remaining_cooldown()
                if min_wait <= 30.0:
                    await asyncio.sleep(max(2.0, min_wait))
                    continue
                res.raise_for_status()
            res.raise_for_status()
            return res.json()
    raise RuntimeError("Exceeded max Groq round-robin retry attempts")


def post_groq_sync_with_round_robin(
    endpoint: str,
    payload: Dict[str, Any],
    api_keys: Sequence[str],
    timeout: float = 15.0,
) -> Dict[str, Any]:
    """Synchronous POST JSON request to Groq rotating across keys on 429/503."""
    shared = _stored_pool()
    if shared is not None:
        return _post_via_shared_pool_sync(shared, endpoint, payload, timeout)
    import json as _json
    import urllib.error as _urllib_error
    import urllib.request as _urllib_request

    pool = get_groq_key_pool(api_keys)
    max_attempts = max(len(pool.keys) * 2, 3)
    body = _json.dumps(payload).encode("utf-8")
    for attempt in range(max_attempts):
        key = pool.next_key()
        req = _urllib_request.Request(
            endpoint,
            data=body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {key}",
                "User-Agent": "HEALTY-Clinical/1.0",
            },
            method="POST",
        )
        try:
            with _urllib_request.urlopen(req, timeout=timeout) as resp:
                return _json.loads(resp.read().decode("utf-8"))
        except _urllib_error.HTTPError as e:
            if e.code in {429, 503} and attempt < max_attempts - 1:
                ra = e.headers.get("Retry-After") if e.headers else None
                try:
                    retry_after = max(1.0, float(ra)) if ra else 15.0
                except ValueError:
                    retry_after = 15.0
                pool.mark_rate_limited(key, retry_after)
                if pool.has_available_key():
                    continue
                min_wait = pool.min_remaining_cooldown()
                if min_wait <= 30.0:
                    time.sleep(max(2.0, min_wait))
                    continue
            raise
    raise RuntimeError("Exceeded max Groq round-robin retry attempts")

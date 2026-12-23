"""Jalankan satu panggilan AI dengan rotasi kunci dari pool. Sinkron (urllib) dan async (httpx).

Pembagian tugas: fungsi ini hanya memutar KUNCI untuk satu penyedia. Pergantian MODEL (404) dan
pergantian PENYEDIA (Groq -> Gemini) tetap tugas pemanggil, sehingga perilaku lama tidak berubah.
"""
from __future__ import annotations

import urllib.error
from collections.abc import Awaitable, Callable, Sequence
from typing import Any, TypeVar

import httpx

from app.application.services.ai_key_pool import AIKeyPool, KeyLease
from app.core.errors import ThirdPartyServiceError
from app.domain.services.ai_routing import OK

T = TypeVar("T")


def _retry_after(headers: Any) -> float | None:
    try:
        return float(headers.get("Retry-After")) if headers and headers.get("Retry-After") else None
    except (TypeError, ValueError):
        return None


def _http_error_body(exc: urllib.error.HTTPError) -> str:
    try:
        return exc.read(2048).decode("utf-8", "replace")
    except Exception:
        return ""


def _no_key(provider: str, pool: AIKeyPool) -> ThirdPartyServiceError:
    if pool.has_keys(provider):
        return ThirdPartyServiceError(f"Semua kunci {provider} sedang dibatasi; coba lagi sebentar.")
    return ThirdPartyServiceError(f"Tidak ada kunci {provider} yang aktif.")


def run_sync(pool: AIKeyPool, provider: str, attempt: Callable[[str], T],
             explicit_keys: Sequence[str] = ()) -> T:
    """``attempt(secret)`` melempar ``urllib.error.HTTPError`` bila penyedia menolak.

    Kunci eksplisit (diberikan konstruktor) dipakai apa adanya tanpa pool, agar perilaku lama dan
    tes karakterisasi tidak berubah.
    """
    if explicit_keys:
        return attempt(explicit_keys[0])
    leases = pool.leases(provider)
    if not leases:
        raise _no_key(provider, pool)
    last: urllib.error.HTTPError | None = None
    for lease in leases:
        try:
            result = attempt(lease.secret)
        except urllib.error.HTTPError as exc:
            outcome = pool.judge(lease, exc.code, _retry_after(exc.headers), _http_error_body(exc))
            pool.report(lease, outcome)
            if not outcome.rotate:
                raise
            last = exc
            continue
        pool.report(lease, OK)
        return result
    assert last is not None
    raise last


async def run_async(pool: AIKeyPool, provider: str, attempt: Callable[[str], Awaitable[httpx.Response]],
                    explicit_keys: Sequence[str] = ()) -> httpx.Response:
    """``attempt(secret)`` mengembalikan ``httpx.Response`` (tanpa raise_for_status). Respons gagal
    terakhir dikembalikan agar pemanggil memutuskan; respons sukses/bukan-salah-kunci langsung kembali."""
    if explicit_keys:
        return await attempt(explicit_keys[0])
    leases: list[KeyLease] = pool.leases(provider)
    if not leases:
        raise _no_key(provider, pool)
    last: httpx.Response | None = None
    for lease in leases:
        resp = await attempt(lease.secret)
        outcome = pool.judge(lease, resp.status_code, _retry_after(resp.headers), _safe_text(resp))
        pool.report(lease, outcome)
        if not outcome.rotate:
            return resp
        last = resp
    assert last is not None
    return last


def _safe_text(resp: httpx.Response) -> str:
    try:
        return resp.text[:2048]
    except Exception:
        return ""

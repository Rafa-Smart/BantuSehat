"""Pembatas permintaan per IP untuk endpoint yang bisa diakses tanpa login."""

import math

from fastapi import HTTPException, Request, status

from app.application.services.sliding_window_limiter import SlidingWindowLimiter

_limiter = SlidingWindowLimiter()


def client_ip(request: Request) -> str:
    """IP klien. Di belakang proxy, entri paling kanan X-Forwarded-For adalah yang dilihat proxy terdekat.

    Entri paling kiri bisa dipalsukan klien, jadi tidak dipakai.
    """
    forwarded = request.headers.get("x-forwarded-for", "")
    hops = [part.strip() for part in forwarded.split(",") if part.strip()]
    if hops:
        return hops[-1]
    return request.client.host if request.client else "unknown"


def ip_rate_limit(bucket: str, *, per_minute: int, per_hour: int | None = None):
    async def enforce(request: Request) -> None:
        ip = client_ip(request)
        windows = [(per_minute, 60)]
        if per_hour is not None:
            windows.append((per_hour, 3600))
        for limit, window in windows:
            retry_after = _limiter.hit(f"{bucket}:{ip}:{window}", limit, window)
            if retry_after > 0:
                raise HTTPException(
                    status.HTTP_429_TOO_MANY_REQUESTS,
                    "Batas permintaan tercapai. Tunggu sebelum mencoba kembali.",
                    headers={"Retry-After": str(math.ceil(retry_after))},
                )

    enforce.__name__ = f"ip_rate_limit_{bucket}"
    return enforce

"""Batas permintaan per kunci dalam jendela geser, dengan memori terbatas.

Berlaku per proses. Jika backend berjalan dengan beberapa worker, batas efektifnya
dikali jumlah worker; untuk batas global diperlukan penghitung di database.
"""

import time
from collections import deque


class SlidingWindowLimiter:
    def __init__(self, max_keys: int = 50_000) -> None:
        if max_keys < 1:
            raise ValueError("max_keys harus minimal 1.")
        self._hits: dict[str, deque[float]] = {}
        self._max_keys = max_keys

    def hit(self, key: str, limit: int, window_seconds: float, now: float | None = None) -> float:
        """Catat satu permintaan. Mengembalikan 0.0 bila diizinkan, atau detik tunggu bila ditolak."""
        if limit < 1 or window_seconds <= 0:
            raise ValueError("Kebijakan batas permintaan tidak valid.")
        current = time.monotonic() if now is None else now
        window = self._hits.get(key)
        if window is None:
            self._evict_if_full()
            window = deque()
            self._hits[key] = window
        cutoff = current - window_seconds
        while window and window[0] <= cutoff:
            window.popleft()
        if len(window) >= limit:
            return max(0.0, window[0] + window_seconds - current)
        window.append(current)
        return 0.0

    def _evict_if_full(self) -> None:
        if len(self._hits) < self._max_keys:
            return
        # Dict menjaga urutan sisip: buang kunci terlama agar memori tetap terbatas.
        for key in list(self._hits)[: max(1, self._max_keys // 10)]:
            del self._hits[key]

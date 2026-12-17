"""Circuit breaker ringan per mirror Overpass.

Mirror publik sering 504/"at capacity"/mengembalikan XML error dengan HTTP 200.
Mirror yang baru gagal dilewati sementara agar permintaan berikutnya tidak
membuang waktu pada server yang sama; bila semua sedang "istirahat", semua dicoba lagi.
"""

from time import monotonic
from typing import Callable, Sequence

COOLDOWN_SECONDS = 60.0


class OverpassMirrorBreaker:
    def __init__(self, clock: Callable[[], float] = monotonic, cooldown: float = COOLDOWN_SECONDS) -> None:
        self._clock = clock
        self._cooldown = cooldown
        self._blocked_until: dict[str, float] = {}

    def record_failure(self, url: str) -> None:
        self._blocked_until[url] = self._clock() + self._cooldown

    def record_success(self, url: str) -> None:
        self._blocked_until.pop(url, None)

    def usable(self, mirrors: Sequence[tuple[str, str]]) -> list[tuple[str, str]]:
        """Mirror yang tidak sedang cooldown; jika semuanya cooldown, kembalikan semua."""
        now = self._clock()
        ready = [m for m in mirrors if self._blocked_until.get(m[0], 0.0) <= now]
        return ready or list(mirrors)

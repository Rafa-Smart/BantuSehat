"""Pencatat durasi per request untuk header Server-Timing.

Hanya menyimpan label tetap dan angka (jumlah panggilan, milidetik): tidak ada URL,
parameter, atau isi request, sehingga aman dikirim ke browser.
"""
from __future__ import annotations

import time
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass, field
from typing import Iterator

_current: ContextVar["RequestTimings | None"] = ContextVar("request_timings", default=None)


@dataclass
class _Metric:
    count: int = 0
    total_ms: float = 0.0


@dataclass
class RequestTimings:
    started: float = field(default_factory=time.perf_counter)
    metrics: dict[str, _Metric] = field(default_factory=dict)

    def add(self, label: str, duration_ms: float) -> None:
        metric = self.metrics.setdefault(label, _Metric())
        metric.count += 1
        metric.total_ms += duration_ms

    def header_value(self) -> str:
        parts = [
            f'{label};desc="n={metric.count}";dur={metric.total_ms:.1f}'
            for label, metric in sorted(self.metrics.items())
        ]
        parts.append(f"app;dur={(time.perf_counter() - self.started) * 1000:.1f}")
        return ", ".join(parts)


def start_request_timing() -> tuple[RequestTimings, object]:
    timings = RequestTimings()
    return timings, _current.set(timings)


def reset_request_timing(token: object) -> None:
    _current.reset(token)  # type: ignore[arg-type]


@contextmanager
def timed(label: str) -> Iterator[None]:
    """Catat durasi blok ke request aktif; tanpa request aktif tidak melakukan apa pun."""
    timings = _current.get()
    if timings is None:
        yield
        return
    started = time.perf_counter()
    try:
        yield
    finally:
        timings.add(label, (time.perf_counter() - started) * 1000)

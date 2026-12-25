"""Measure ASGI in-process latency for core local backend endpoints.

Saves raw metrics to docs/eval/api_benchmark.json without fabricating cloud latencies.
"""

from __future__ import annotations

import asyncio
import json
import statistics
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

import httpx  # noqa: E402
from app.main import app  # noqa: E402


async def measure_endpoint(
    client: httpx.AsyncClient,
    method: str,
    path: str,
    json_body: dict | None = None,
    iterations: int = 30,
) -> dict:
    latencies_ms: list[float] = []
    # Warm-up
    await client.request(method, path, json=json_body)
    status_code = 0
    for _ in range(iterations):
        t0 = time.perf_counter()
        resp = await client.request(method, path, json=json_body)
        elapsed_ms = (time.perf_counter() - t0) * 1000.0
        status_code = resp.status_code
        latencies_ms.append(elapsed_ms)

    latencies_sorted = sorted(latencies_ms)
    p50 = statistics.median(latencies_sorted)
    p95_idx = min(len(latencies_sorted) - 1, int(0.95 * len(latencies_sorted)))
    return {
        "method": method,
        "path": path,
        "iterations": iterations,
        "status_code": status_code,
        "min_ms": round(latencies_sorted[0], 3),
        "p50_ms": round(p50, 3),
        "p95_ms": round(latencies_sorted[p95_idx], 3),
        "max_ms": round(latencies_sorted[-1], 3),
    }


async def run_benchmark() -> dict:
    from types import SimpleNamespace
    from unittest.mock import AsyncMock
    from app.presentation.dependencies import (
        get_consume_patient_rate_limit_use_case,
        get_patient_consent_use_case,
    )
    from app.presentation.patient_security import get_token_verifier

    old_overrides = app.dependency_overrides.copy()
    app.dependency_overrides[get_token_verifier] = lambda: SimpleNamespace(verify=AsyncMock(return_value="bench-user"))
    app.dependency_overrides[get_patient_consent_use_case] = lambda: SimpleNamespace(
        execute=AsyncMock(return_value=SimpleNamespace(notice_version="v1", accepted_at="2026-12-01"))
    )
    app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: SimpleNamespace(
        execute=AsyncMock(return_value=0)
    )
    try:
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport,
            base_url="http://benchmark",
            headers={"Authorization": "Bearer bench"},
        ) as client:
            endpoints = [
                ("GET", "/health", None),
                ("GET", "/api/v1/screening/modules", None),
                ("POST", "/api/v1/screening/tbc/next", {"answers": {}}),
            ]
            results = []
            for method, path, body in endpoints:
                results.append(await measure_endpoint(client, method, path, json_body=body))
    finally:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(old_overrides)
    return {
        "scope": "in-process ASGI (excludes network RTT and external Supabase/Gemini latency)",
        "results": results,
    }


def main() -> int:
    report = asyncio.run(run_benchmark())
    out_path = ROOT / "docs" / "eval" / "api_benchmark.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved {out_path.relative_to(ROOT)}")
    for item in report["results"]:
        print(f"  {item['method']} {item['path']} -> p50={item['p50_ms']}ms p95={item['p95_ms']}ms (status={item['status_code']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

"""Ukur latensi jaringan sungguhan ke backend (produksi atau lokal): p50/p95 + rincian Server-Timing.

Berbeda dengan benchmark_api.py (in-process), skrip ini mencakup RTT, TLS, auth, dan Supabase.

  .venv/bin/python scripts/measure_latency.py                       # endpoint publik produksi
  .venv/bin/python scripts/measure_latency.py --login               # + endpoint pasien (prompt tersembunyi)
  .venv/bin/python scripts/measure_latency.py --api http://localhost:8000/api/v1 --runs 20

Mode --login meminta email & sandi akun UJI di prompt (sandi tidak tampil, tidak disimpan);
token hanya ada di memori. Hasil disimpan ke docs/eval/latency_<label>.json.
"""
from __future__ import annotations

import argparse
import getpass
import json
import re
import statistics
import sys
import time
from pathlib import Path

import httpx

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_API = "https://rafa-smart-ai-healty-backend.hf.space/api/v1"
PUBLIC = ["/health", "/ready", "/screening/modules"]
PATIENT = ["/me/bootstrap", "/community/me", "/privacy/consent", "/profile/medical", "/reminders/doses"]
_TIMING = re.compile(r'([a-z_]+)(?:;desc="n=(\d+)")?;dur=([0-9.]+)')


def _env(name: str) -> str:
    sys.path.insert(0, str(ROOT / "scripts"))
    from bantusehat_setup.envfile import read_env
    return read_env(ROOT / ".env").get(name, "") if (ROOT / ".env").exists() else ""


def login(supabase_url: str, publishable_key: str) -> str:
    email = input("  Email akun uji: ").strip()
    password = getpass.getpass("  Sandi (tersembunyi): ")
    response = httpx.post(f"{supabase_url.rstrip('/')}/auth/v1/token?grant_type=password",
                          headers={"apikey": publishable_key}, json={"email": email, "password": password},
                          timeout=20)
    if response.status_code != 200:
        raise SystemExit(f"  Login gagal (HTTP {response.status_code}).")
    return response.json()["access_token"]


def measure(client: httpx.Client, path: str, runs: int) -> dict:
    client.get(path)  # pemanasan: koneksi + cache JWKS
    totals, timings, status = [], {}, 0
    for _ in range(runs):
        started = time.perf_counter()
        response = client.get(path)
        totals.append((time.perf_counter() - started) * 1000)
        status = response.status_code
        for label, count, dur in _TIMING.findall(response.headers.get("server-timing", "")):
            entry = timings.setdefault(label, {"n": [], "ms": []})
            entry["n"].append(int(count or 0))
            entry["ms"].append(float(dur))
    totals.sort()
    return {
        "path": path, "status": status, "runs": runs,
        "p50_ms": round(statistics.median(totals), 1),
        "p95_ms": round(totals[min(len(totals) - 1, int(0.95 * len(totals)))], 1),
        "server_timing_p50": {k: {"calls": statistics.median(v["n"]), "ms": round(statistics.median(v["ms"]), 1)}
                              for k, v in timings.items()},
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--api", default=DEFAULT_API)
    parser.add_argument("--runs", type=int, default=10)
    parser.add_argument("--login", action="store_true")
    parser.add_argument("--label", default="sekarang")
    args = parser.parse_args()

    headers = {"accept-encoding": "gzip"}
    paths = list(PUBLIC)
    if args.login:
        supabase_url = _env("SUPABASE_URL") or input("  SUPABASE_URL: ").strip()
        key = _env("SUPABASE_PUBLISHABLE_KEY") or _env("SUPABASE_ANON_KEY") or input("  Publishable key: ").strip()
        headers["authorization"] = f"Bearer {login(supabase_url, key)}"
        paths += PATIENT

    with httpx.Client(base_url=args.api.rstrip("/"), headers=headers, timeout=60) as client:
        results = [measure(client, path, args.runs) for path in paths]
    for item in results:
        detail = " ".join(f"{k}={v['ms']}ms×{v['calls']:g}" for k, v in item["server_timing_p50"].items())
        print(f"  {item['path']:<22} HTTP {item['status']}  p50={item['p50_ms']}ms  p95={item['p95_ms']}ms  {detail}")
    out = ROOT / "docs" / "eval" / f"latency_{args.label}.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps({"api": args.api, "results": results}, indent=2) + "\n", encoding="utf-8")
    print(f"  Disimpan: {out.relative_to(ROOT)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

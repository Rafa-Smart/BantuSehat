"""Invoke all protected notification dispatchers from a 5-minute scheduler.

Setiap dispatcher di backend memeriksa secret-nya sendiri (TELEGRAM_, WEB_PUSH_, dan
CONSULTATION_DISPATCH_SECRET). Secret khusus yang kosong jatuh ke secret Telegram, sama
seperti fallback di backend.
"""

import json
import os
import sys
from urllib import request, error

MAIN_SECRET = "HEALTY_NOTIFICATION_CRON_SECRET"

# Jendela 30 menit harus sama dengan DEFAULT_DISPATCH_WINDOW_MINUTES di backend.
DISPATCHERS = (
    ("/api/v1/telegram/dispatch-due?window_minutes=30", MAIN_SECRET),
    ("/api/v1/notifications/dispatch-due?window_minutes=30", "HEALTY_WEB_PUSH_DISPATCH_SECRET"),
    ("/api/v1/notifications/consultations/dispatch-due", "HEALTY_CONSULTATION_DISPATCH_SECRET"),
)


def secret_for(env_name: str, environ=os.environ) -> str:
    return (environ.get(env_name) or "").strip() or (environ.get(MAIN_SECRET) or "").strip()


def main() -> int:
    base_url = os.environ.get("HEALTY_BACKEND_URL", "").rstrip("/")
    if not base_url.startswith("https://") or not secret_for(MAIN_SECRET):
        print(f"HEALTY_BACKEND_URL (HTTPS) and {MAIN_SECRET} are required.", file=sys.stderr)
        return 2
    failed = False
    for path, env_name in DISPATCHERS:
        req = request.Request(
            base_url + path,
            data=b"{}",
            headers={"Content-Type": "application/json", "X-Cron-Secret": secret_for(env_name)},
            method="POST",
        )
        try:
            with request.urlopen(req, timeout=45) as response:
                result = json.load(response)
            print(json.dumps({"path": path, "result": result}, ensure_ascii=False))
        except error.HTTPError as exc:
            failed = True
            hint = f" (periksa secret {env_name})" if exc.code == 403 else ""
            print(f"Dispatch failed for {path}: HTTP {exc.code}{hint}", file=sys.stderr)
        except (error.URLError, TimeoutError, ValueError) as exc:
            failed = True
            print(f"Dispatch failed for {path}: {type(exc).__name__}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

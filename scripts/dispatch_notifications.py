"""Invoke all protected notification dispatchers from a 5-minute scheduler."""

import json
import os
import sys
from urllib import request, error


# Jendela 30 menit harus sama dengan DEFAULT_DISPATCH_WINDOW_MINUTES di backend.
PATHS = (
    "/api/v1/telegram/dispatch-due?window_minutes=30",
    "/api/v1/notifications/dispatch-due?window_minutes=30",
    "/api/v1/notifications/consultations/dispatch-due",
)


def main() -> int:
    base_url = os.environ.get("HEALTY_BACKEND_URL", "").rstrip("/")
    secret = os.environ.get("HEALTY_NOTIFICATION_CRON_SECRET", "")
    if not base_url.startswith("https://") or not secret:
        print("HEALTY_BACKEND_URL (HTTPS) and HEALTY_NOTIFICATION_CRON_SECRET are required.", file=sys.stderr)
        return 2
    failed = False
    for path in PATHS:
        req = request.Request(
            base_url + path,
            data=b"{}",
            headers={"Content-Type": "application/json", "X-Cron-Secret": secret},
            method="POST",
        )
        try:
            with request.urlopen(req, timeout=45) as response:
                result = json.load(response)
            print(json.dumps({"path": path, "result": result}, ensure_ascii=False))
        except (error.URLError, TimeoutError, ValueError) as exc:
            failed = True
            print(f"Dispatch failed for {path}: {type(exc).__name__}", file=sys.stderr)
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())

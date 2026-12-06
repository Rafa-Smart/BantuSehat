"""Register BantuSehat's Telegram callback endpoint after backend deployment."""

import json
import os
import sys
from urllib import request


def main() -> int:
    base = os.environ.get("HEALTY_BACKEND_URL", "").rstrip("/")
    token = os.environ.get("TELEGRAM_BOT_TOKEN", "")
    secret = os.environ.get("TELEGRAM_WEBHOOK_SECRET_TOKEN", "")
    if not base.startswith("https://") or not token or not secret:
        print("HTTPS backend URL, bot token, and webhook secret are required.", file=sys.stderr)
        return 2
    body = json.dumps({
        "url": f"{base}/api/v1/telegram/webhook",
        "secret_token": secret,
        "allowed_updates": ["callback_query"],
        "drop_pending_updates": False,
    }).encode()
    req = request.Request(
        f"https://api.telegram.org/bot{token}/setWebhook",
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with request.urlopen(req, timeout=15) as response:
        result = json.load(response)
    if not result.get("ok"):
        print("Telegram rejected webhook registration.", file=sys.stderr)
        return 1
    print("Telegram webhook registered.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

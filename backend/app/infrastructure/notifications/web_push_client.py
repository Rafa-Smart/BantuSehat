import asyncio
import json
from typing import Any

# pywebpush (+ aiohttp) dimuat saat pertama kali mengirim, bukan saat backend start: ~1 dtk
# lebih cepat setiap kali Space restart.


class WebPushClient:
    def __init__(self, private_key: str, subject: str):
        self._private_key = private_key.strip().replace("\\n", "\n")
        self._subject = subject.strip()

    @property
    def is_configured(self) -> bool:
        return bool(self._private_key and self._subject)

    async def send(self, subscription: dict[str, Any], payload: dict[str, Any]) -> tuple[bool, bool]:
        if not self.is_configured:
            return False, False
        from pywebpush import WebPushException, webpush

        try:
            await asyncio.to_thread(
                webpush,
                subscription_info={
                    "endpoint": subscription["endpoint"],
                    "keys": {"p256dh": subscription["p256dh"], "auth": subscription["auth_secret"]},
                },
                data=json.dumps(payload),
                vapid_private_key=self._private_key,
                vapid_claims={"sub": self._subject},
                ttl=3600,
            )
            return True, False
        except WebPushException as exc:
            status = getattr(getattr(exc, "response", None), "status_code", None)
            return False, status in {404, 410}
        except Exception:
            return False, False

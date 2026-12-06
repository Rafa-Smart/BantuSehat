"""Web push subscription & dispatch repository port."""

from typing import Any, Protocol


class WebPushRepository(Protocol):
    async def get_status(self, patient_id: str) -> dict[str, Any]: ...
    async def set_preferences(self, patient_id: str, *, web: bool | None = None, native: bool | None = None) -> None: ...
    async def add_subscription(self, patient_id: str, endpoint: str, p256dh: str, auth_secret: str) -> None: ...
    async def remove_subscription(self, patient_id: str, endpoint: str) -> None: ...
    async def list_web_enabled_profiles(self) -> list[dict[str, Any]]: ...
    async def list_subscriptions(self, patient_id: str) -> list[dict[str, Any]]: ...

    async def claim(
        self,
        subscription_id: str,
        reminder_id: str,
        scheduled_date: str,
        scheduled_time: str,
        phase: str,
    ) -> bool: ...

    async def finish(
        self,
        subscription_id: str,
        reminder_id: str,
        scheduled_date: str,
        scheduled_time: str,
        phase: str,
        status: str,
    ) -> None: ...

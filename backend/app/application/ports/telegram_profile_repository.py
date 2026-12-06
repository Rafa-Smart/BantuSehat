"""Telegram profile & reminder dispatch repository port."""

from typing import Any, Dict, List, Optional, Protocol


class TelegramProfileRepository(Protocol):
    async def get_profile(self, user_id: str) -> Optional[Dict[str, Any]]: ...
    async def ensure_profile_exists(self, user_id: str) -> Dict[str, Any]: ...
    async def update_profile(self, user_id: str, fields: Dict[str, Any]) -> Dict[str, Any]: ...
    async def list_telegram_enabled_profiles(self) -> List[Dict[str, Any]]: ...
    async def get_profile_by_chat(self, chat_id: int) -> Optional[Dict[str, Any]]: ...
    async def list_active_reminders_for_patient(self, patient_id: str) -> List[Dict[str, Any]]: ...

    async def has_dispatch_record(
        self,
        *,
        reminder_id: str,
        scheduled_date: str,
        scheduled_time: str,
        phase: str,
    ) -> bool: ...

    async def claim_dispatch(
        self,
        *,
        reminder_id: str,
        patient_id: str,
        scheduled_date: str,
        scheduled_time: str,
        phase: str,
    ) -> bool: ...

    async def record_dispatch(
        self,
        *,
        reminder_id: str,
        patient_id: str,
        scheduled_date: str,
        scheduled_time: str,
        phase: str,
        status: str,
        telegram_message_id: Optional[int] = None,
        error_message: Optional[str] = None,
    ) -> None: ...

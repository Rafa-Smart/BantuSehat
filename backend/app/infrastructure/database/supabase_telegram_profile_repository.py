import httpx
import logging
from typing import Any, Dict, List, Optional
from app.infrastructure.database.supabase_client import SupabaseClient

logger = logging.getLogger("healty.telegram.repo")


class SupabaseTelegramProfileRepository:
    """Repository Supabase untuk profil nomor HP, tautan Telegram, dan log pengiriman pengingat."""

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def get_profile(self, user_id: str) -> Optional[Dict[str, Any]]:
        rows = await self._client.get(
            "profiles",
            params={
                "id": f"eq.{user_id}",
                "select": (
                    "id,full_name,phone_number,timezone,telegram_chat_id,"
                    "telegram_username,telegram_first_name,"
                    "telegram_notifications_enabled,telegram_linked_at"
                ),
                "limit": 1,
            },
        )
        return rows[0] if rows else None

    async def ensure_profile_exists(self, user_id: str) -> Dict[str, Any]:
        existing = await self.get_profile(user_id)
        if existing:
            return existing
        rows = await self._client.post(
            "profiles",
            {"id": user_id, "full_name": "", "timezone": "Asia/Jakarta"},
        )
        return rows[0] if rows else {"id": user_id, "timezone": "Asia/Jakarta"}

    async def update_profile(self, user_id: str, fields: Dict[str, Any]) -> Dict[str, Any]:
        await self.ensure_profile_exists(user_id)
        try:
            rows = await self._client.patch(
                "profiles",
                params={"id": f"eq.{user_id}"},
                data=fields,
            )
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 409 and "telegram_chat_id" in exc.response.text:
                # Indeks unik: satu akun Telegram hanya boleh tertaut ke satu akun BantuSehat.
                raise ValueError(
                    "Akun Telegram ini sudah tertaut ke akun BantuSehat lain. "
                    "Putuskan tautan di akun tersebut atau gunakan akun Telegram yang berbeda."
                ) from None
            raise
        return rows[0] if rows else {"id": user_id, **fields}

    async def list_telegram_enabled_profiles(self) -> List[Dict[str, Any]]:
        return await self._client.get(
            "profiles",
            params={
                "telegram_notifications_enabled": "eq.true",
                "telegram_chat_id": "not.is.null",
                "select": "id,full_name,phone_number,timezone,telegram_chat_id,telegram_username",
            },
        )

    async def get_profile_by_chat(self, chat_id: int) -> Optional[Dict[str, Any]]:
        rows = await self._client.get("profiles", params={
            "telegram_chat_id": f"eq.{chat_id}",
            "select": "id,telegram_chat_id,telegram_notifications_enabled",
            "limit": 1,
        })
        return rows[0] if rows else None

    async def list_active_reminders_for_patient(self, patient_id: str) -> List[Dict[str, Any]]:
        return await self._client.get(
            "patient_reminders",
            params={
                "patient_id": f"eq.{patient_id}",
                "is_active": "eq.true",
                "select": "id,patient_id,title,reminder_type,dosage_instructions,scheduled_times,start_date,end_date,is_active",
            },
        )

    async def has_dispatch_record(
        self, reminder_id: str, scheduled_date: str, scheduled_time: str, phase: str = "due"
    ) -> bool:
        rows = await self._client.get(
            "patient_reminder_telegram_dispatches",
            params={
                "reminder_id": f"eq.{reminder_id}",
                "scheduled_date": f"eq.{scheduled_date}",
                "scheduled_time": f"eq.{scheduled_time}",
                "phase": f"eq.{phase}",
                "status": "eq.sent",
                "select": "id",
                "limit": 1,
            },
        )
        return bool(rows)

    async def claim_dispatch(self, *, reminder_id: str, patient_id: str, scheduled_date: str,
                             scheduled_time: str, phase: str, telegram_chat_id: int) -> bool:
        return bool(await self._client.rpc("claim_telegram_reminder_dispatch", {
            "p_reminder_id": reminder_id, "p_patient_id": patient_id,
            "p_scheduled_date": scheduled_date, "p_scheduled_time": scheduled_time,
            "p_phase": phase, "p_chat_id": telegram_chat_id,
        }))

    async def record_dispatch(
        self,
        *,
        reminder_id: str,
        patient_id: str,
        scheduled_date: str,
        scheduled_time: str,
        telegram_chat_id: int,
        status: str,
        phase: str = "due",
        telegram_message_id: Optional[int] = None,
        error_detail: Optional[str] = None,
    ) -> None:
        try:
            await self._client.patch(
                "patient_reminder_telegram_dispatches",
                params={"reminder_id": f"eq.{reminder_id}", "scheduled_date": f"eq.{scheduled_date}",
                        "scheduled_time": f"eq.{scheduled_time}", "phase": f"eq.{phase}"},
                data={"telegram_message_id": telegram_message_id, "status": status,
                      "error_detail": error_detail},
            )
        except Exception as exc:
            logger.warning("Gagal mencatat log dispatch Telegram (%s): %s", reminder_id, type(exc).__name__)

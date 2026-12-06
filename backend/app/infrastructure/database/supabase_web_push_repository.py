from typing import Any

from app.infrastructure.database.supabase_client import SupabaseClient


class SupabaseWebPushRepository:
    def __init__(self, client: SupabaseClient):
        self._client = client

    async def get_status(self, patient_id: str) -> dict[str, Any]:
        rows = await self._client.get("profiles", {"id": f"eq.{patient_id}",
                                                  "select": "web_notifications_enabled,native_notifications_enabled", "limit": 1})
        subscriptions = await self._client.get("patient_web_push_subscriptions", {
            "patient_id": f"eq.{patient_id}", "select": "id", "limit": 1,
        })
        profile = rows[0] if rows else {}
        return {"web_enabled": bool(profile.get("web_notifications_enabled")),
                "native_enabled": bool(profile.get("native_notifications_enabled", True)),
                "has_web_subscription": bool(subscriptions)}

    async def set_preferences(self, patient_id: str, *, web: bool | None = None,
                              native: bool | None = None) -> None:
        fields: dict[str, Any] = {}
        if web is not None:
            fields["web_notifications_enabled"] = web
        if native is not None:
            fields["native_notifications_enabled"] = native
        if fields:
            await self._client.patch("profiles", {"id": f"eq.{patient_id}"}, fields)

    async def add_subscription(self, patient_id: str, endpoint: str, p256dh: str, auth_secret: str) -> None:
        rows = await self._client.get("patient_web_push_subscriptions", {
            "endpoint": f"eq.{endpoint}", "select": "id,patient_id", "limit": 1,
        })
        if rows:
            await self._client.patch("patient_web_push_subscriptions", {"id": f"eq.{rows[0]['id']}"},
                                     {"patient_id": patient_id, "p256dh": p256dh, "auth_secret": auth_secret})
        else:
            await self._client.post("patient_web_push_subscriptions", {
                "patient_id": patient_id, "endpoint": endpoint,
                "p256dh": p256dh, "auth_secret": auth_secret,
            })

    async def remove_subscription(self, patient_id: str, endpoint: str) -> None:
        await self._client.delete("patient_web_push_subscriptions", {
            "patient_id": f"eq.{patient_id}", "endpoint": f"eq.{endpoint}",
        })

    async def list_web_enabled_profiles(self) -> list[dict[str, Any]]:
        return await self._client.get("profiles", {
            "web_notifications_enabled": "eq.true", "select": "id,timezone",
        })

    async def list_subscriptions(self, patient_id: str) -> list[dict[str, Any]]:
        return await self._client.get("patient_web_push_subscriptions", {
            "patient_id": f"eq.{patient_id}", "select": "id,endpoint,p256dh,auth_secret",
        })

    async def claim(self, subscription_id: str, reminder_id: str, scheduled_date: str,
                    scheduled_time: str, phase: str) -> bool:
        return bool(await self._client.rpc("claim_web_push_dispatch", {
            "p_subscription_id": subscription_id, "p_reminder_id": reminder_id,
            "p_scheduled_date": scheduled_date, "p_scheduled_time": scheduled_time,
            "p_phase": phase,
        }))

    async def finish(self, subscription_id: str, reminder_id: str, scheduled_date: str,
                     scheduled_time: str, phase: str, status: str) -> None:
        await self._client.patch("patient_web_push_dispatches", {
            "subscription_id": f"eq.{subscription_id}", "reminder_id": f"eq.{reminder_id}",
            "scheduled_date": f"eq.{scheduled_date}", "scheduled_time": f"eq.{scheduled_time}",
            "phase": f"eq.{phase}",
        }, {"status": status})

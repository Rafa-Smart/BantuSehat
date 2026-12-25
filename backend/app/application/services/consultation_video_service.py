"""Authorize a scheduled 1:1 consultation before issuing Daily credentials."""

import logging
from datetime import datetime, timedelta, timezone
from uuid import UUID

from app.application.services.community_service import CommunityError, CommunityService
from app.application.services.community.no_show_rule import NO_SHOW_MESSAGE
from app.application.ports.video_gateway import VideoGateway, VideoUnavailable

logger = logging.getLogger(__name__)


class ConsultationVideoService:
    def __init__(self, community: CommunityService, daily: VideoGateway):
        self.community = community
        self.daily = daily

    async def join_credentials(self, user_id: str, appointment_id: UUID) -> dict:
        appointment = await self.community.appointment(user_id, appointment_id)
        if appointment["status"] == "no_show":
            raise CommunityError(NO_SHOW_MESSAGE, 410)
        if appointment["status"] != "confirmed":
            raise CommunityError("Konsultasi belum dikonfirmasi dokter.", 409)
        await self.community.require_role(appointment["doctor_id"], "doctor")
        slots = await self.community.db.get("doctor_slots", {"id": f"eq.{appointment['slot_id']}", "limit": 1})
        if not slots:
            raise CommunityError("Jadwal konsultasi tidak ditemukan.", 404)
        if slots[0].get("kind", "video") != "video":
            raise CommunityError("Janji ini tatap muka, tidak memakai ruang video.", 409)
        start = datetime.fromisoformat(slots[0]["starts_at"].replace("Z", "+00:00"))
        end = datetime.fromisoformat(slots[0]["ends_at"].replace("Z", "+00:00"))
        now = datetime.now(timezone.utc)
        checked = await self.community.close_if_no_show({**appointment, "doctor_slots": slots[0]})
        if checked["status"] == "no_show":
            raise CommunityError(NO_SHOW_MESSAGE, 410)
        if now < start - timedelta(minutes=5):
            raise CommunityError("Ruang video tersedia 5 menit sebelum jadwal.", 409)
        if now >= end:
            raise CommunityError("Waktu konsultasi sudah berakhir.", 410)
        room_name = f"bs-{appointment_id.hex}"
        start_epoch, end_epoch = int(start.timestamp()), int(end.timestamp())
        try:
            room_url = await self.daily.ensure_room(room_name, start_epoch, end_epoch)
            member = await self.community.member(user_id, create=False)
            token = await self.daily.token(room_name, user_id, member["display_name"], start_epoch, end_epoch)
        except VideoUnavailable as exc:
            raise CommunityError(str(exc), 503) from exc
        await self._mark_patient_joined(user_id, appointment, appointment_id)
        if appointment.get("daily_room_name") != room_name:
            try:
                await self.community.db.patch(
                    "consultation_appointments",
                    {"id": f"eq.{appointment_id}", "status": "eq.confirmed"},
                    {"daily_room_name": room_name, "daily_room_expires_at": end.isoformat()},
                )
            except Exception as exc:
                logger.warning(
                    "Gagal menyimpan ruang video untuk konsultasi %s: %s",
                    appointment_id,
                    type(exc).__name__,
                )
                raise CommunityError("Ruang video belum dapat disiapkan. Coba kembali nanti.", 503) from exc

        # Register the room before rechecking status so a concurrent completion can find it.
        latest = await self.community.appointment(user_id, appointment_id)
        if latest["status"] != "confirmed" or datetime.now(timezone.utc) >= end:
            await self._close(appointment_id, latest)
            raise CommunityError("Ruang video sudah ditutup.", 410)
        if latest.get("daily_room_name") != room_name:
            raise CommunityError("Ruang video belum dapat disiapkan. Coba kembali nanti.", 503)
        return {
            "room_url": room_url,
            "token": token,
            "starts_at": start.isoformat(),
            "expires_at": end.isoformat(),
        }

    async def _mark_patient_joined(self, user_id: str, appointment: dict, appointment_id: UUID) -> None:
        """Catat kedatangan pasien pertama kali; dipakai aturan pasien tidak datang."""
        if user_id != appointment["patient_id"] or appointment.get("patient_joined_at"):
            return
        try:
            await self.community.db.patch(
                "consultation_appointments",
                {"id": f"eq.{appointment_id}", "patient_joined_at": "is.null"},
                {"patient_joined_at": datetime.now(timezone.utc).isoformat()},
            )
        except Exception as exc:
            logger.warning("Gagal mencatat kedatangan pasien %s: %s", appointment_id, type(exc).__name__)

    async def close_completed_room(self, appointment_id: UUID, appointment: dict) -> None:
        if (appointment.get("status") == "completed"
                and appointment.get("daily_room_name") == f"bs-{appointment_id.hex}"):
            await self._close(appointment_id, appointment)

    async def _close(self, appointment_id: UUID, appointment: dict) -> None:
        try:
            await self.daily.close_room(
                f"bs-{appointment_id.hex}", [appointment["patient_id"], appointment["doctor_id"]],
            )
        except VideoUnavailable:
            logger.warning("Daily belum menutup ruang konsultasi %s.", appointment_id)

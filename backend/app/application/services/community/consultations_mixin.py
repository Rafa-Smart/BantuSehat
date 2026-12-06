from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

import httpx

from app.application.ports.community_store import CommunityStore
from .constants import (
    ALLOWED_MEDIA_MIME,
    COMMUNITY_RATE_LIMIT_ACTIONS,
    DELETED_COMMENT_PLACEHOLDER,
    MAX_COMMENT_DEPTH,
    MAX_IMAGE_BYTES,
    MAX_POST_MEDIA_ITEMS,
    MAX_POST_VIDEO_ITEMS,
    MAX_VIDEO_BYTES,
    VALID_COMMENT_SORTS,
    VALID_FEED_SORTS,
    CommunityError,
)

class CommunityConsultationsMixin:
    async def slots(self, doctor_id: UUID) -> list[dict]:
        self.ready()
        slots = await self.db.get("doctor_slots", {
            "doctor_id": f"eq.{doctor_id}", "is_open": "eq.true",
            "starts_at": f"gt.{datetime.now(timezone.utc).isoformat()}",
            "order": "starts_at.asc", "limit": 100,
        })
        if not slots:
            return []
        active = await self.db.get("consultation_appointments", {
            "slot_id": f"in.({','.join(row['id'] for row in slots)})",
            "status": "in.(requested,confirmed)", "select": "slot_id", "limit": 100,
        })
        booked_ids = {row["slot_id"] for row in active}
        return [row for row in slots if row["id"] not in booked_ids]

    async def create_slot(self, doctor_id: str, start: datetime) -> dict:
        await self.require_role(doctor_id, "doctor")
        await self.limit(doctor_id, "slot", 100)
        start = start.astimezone(timezone.utc)
        if not datetime.now(timezone.utc) + timedelta(minutes=30) <= start <= datetime.now(timezone.utc) + timedelta(days=60):
            raise CommunityError("Jadwal harus 30 menit sampai 60 hari dari sekarang.")
        rows = await self.db.post("doctor_slots", {
            "doctor_id": doctor_id, "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(minutes=20)).isoformat(),
        })
        return rows[0]

    async def close_slot(self, doctor_id: str, slot_id: UUID) -> None:
        await self.require_role(doctor_id, "doctor")
        try:
            closed = await self.db.rpc("close_community_doctor_slot", {
                "p_doctor": doctor_id, "p_slot": str(slot_id),
            })
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 400:
                raise CommunityError("Jadwal sudah dipesan. Proses janji terlebih dahulu.", 409) from exc
            raise
        if closed is not True:
            raise CommunityError("Jadwal tidak ditemukan atau sudah ditutup.", 404)

    async def book(self, patient_id: str, slot_id: UUID, note: str) -> dict:
        await self.member(patient_id)
        await self.limit(patient_id, "book", 10)
        rows = await self.db.get("doctor_slots", {"id": f"eq.{slot_id}", "is_open": "eq.true", "limit": 1})
        if not rows or datetime.fromisoformat(rows[0]["starts_at"].replace("Z", "+00:00")) <= datetime.now(timezone.utc):
            raise CommunityError("Jadwal ini sudah tidak tersedia.", 409)
        if rows[0]["doctor_id"] == patient_id:
            raise CommunityError("Dokter tidak dapat memesan jadwal sendiri.", 409)
        await self.require_role(rows[0]["doctor_id"], "doctor")
        try:
            booked = await self.db.rpc("book_community_consultation", {
                "p_slot": str(slot_id), "p_patient": patient_id, "p_note": note.strip(),
            })
        except httpx.HTTPStatusError as exc:
            if exc.response.status_code == 409:
                raise CommunityError("Jadwal baru saja dipesan. Pilih waktu lain.", 409) from exc
            if exc.response.status_code == 400:
                raise CommunityError("Jadwal atau kuota bulan ini sudah tidak tersedia.", 409) from exc
            raise
        return booked[0] if isinstance(booked, list) else booked

    async def appointments(self, user_id: str) -> list[dict]:
        member = await self.member(user_id)
        field = "doctor_id" if member["role"] == "doctor" else "patient_id"
        rows = await self.db.get("consultation_appointments", {
            field: f"eq.{user_id}", "order": "created_at.desc", "limit": 100,
            "select": "id,slot_id,patient_id,doctor_id,status,note,doctor_note,created_at,doctor_slots(starts_at,ends_at)",
        })
        if not rows:
            return []
        participant_ids = sorted({r["patient_id"] for r in rows} | {r["doctor_id"] for r in rows})
        people = await self.db.get("community_members", {
            "user_id": f"in.({','.join(participant_ids)})",
            "select": "user_id,display_name,specialty",
        })
        names = {p["user_id"]: p for p in people}
        for row in rows:
            patient = names.get(row["patient_id"], {})
            doctor = names.get(row["doctor_id"], {})
            row["patient_name"] = patient.get("display_name") or "Pasien"
            row["doctor_name"] = doctor.get("display_name") or "Dokter"
            row["doctor_specialty"] = doctor.get("specialty") or ""
        return rows

    async def appointment(self, user_id: str, appointment_id: UUID) -> dict:
        rows = await self.db.get("consultation_appointments", {"id": f"eq.{appointment_id}", "limit": 1})
        if not rows:
            raise CommunityError("Janji tidak ditemukan.", 404)
        row = rows[0]
        if user_id not in (row["doctor_id"], row["patient_id"]):
            raise CommunityError("Janji ini bukan milik akun Anda.", 403)
        return row

    async def appointment_detail(self, user_id: str, appointment_id: UUID) -> dict:
        rows = await self.db.get("consultation_appointments", {
            "id": f"eq.{appointment_id}",
            "select": "id,slot_id,patient_id,doctor_id,status,note,doctor_note,daily_room_name,daily_room_expires_at,created_at,doctor_slots(starts_at,ends_at)",
            "limit": 1,
        })
        if not rows:
            raise CommunityError("Janji tidak ditemukan.", 404)
        row = rows[0]
        if user_id not in (row["doctor_id"], row["patient_id"]):
            raise CommunityError("Janji ini bukan milik akun Anda.", 403)
        people = await self.db.get("community_members", {
            "user_id": f"in.({row['patient_id']},{row['doctor_id']})",
            "select": "user_id,display_name,specialty",
        })
        names = {p["user_id"]: p for p in people}
        patient = names.get(row["patient_id"], {})
        doctor = names.get(row["doctor_id"], {})
        row["patient_name"] = patient.get("display_name") or "Pasien"
        row["doctor_name"] = doctor.get("display_name") or "Dokter"
        row["doctor_specialty"] = doctor.get("specialty") or ""
        row["server_now"] = datetime.now(timezone.utc).isoformat()
        return row

    async def change_appointment(self, user_id: str, appointment_id: UUID, action: str) -> dict:
        row = await self.appointment(user_id, appointment_id)
        if action in ("confirm", "decline") and (user_id != row["doctor_id"] or row["status"] != "requested"):
            raise CommunityError("Permintaan ini tidak dapat diproses.", 409)
        if action == "cancel" and row["status"] not in ("requested", "confirmed"):
            raise CommunityError("Janji ini tidak dapat dibatalkan.", 409)
        if action == "complete":
            if user_id != row["doctor_id"] or row["status"] != "confirmed":
                raise CommunityError("Hanya dokter yang dapat menyelesaikan janji terkonfirmasi.", 409)
            await self.require_role(user_id, "doctor")
        if action in ("confirm", "cancel", "complete"):
            slots = await self.db.get("doctor_slots", {"id": f"eq.{row['slot_id']}", "limit": 1})
            start = datetime.fromisoformat(slots[0]["starts_at"].replace("Z", "+00:00")) if slots else None
            now = datetime.now(timezone.utc)
            if action in ("confirm", "cancel") and (start is None or start - timedelta(minutes=5) <= now):
                raise CommunityError("Janji sudah memasuki waktu konsultasi.", 409)
            if action == "complete" and (start is None or now < start - timedelta(minutes=5)):
                raise CommunityError("Konsultasi hanya dapat diselesaikan setelah ruang sesi dibuka.", 409)
        if action == "confirm":
            await self.require_role(user_id, "doctor")
        if action not in ("confirm", "decline", "cancel", "complete"):
            raise CommunityError("Tindakan tidak dikenal.")
        next_status = {
            "confirm": "confirmed",
            "decline": "declined",
            "cancel": "cancelled",
            "complete": "completed",
        }[action]
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "status": f"eq.{row['status']}",
        }, {"status": next_status, "updated_at": datetime.now(timezone.utc).isoformat()})
        if not updated:
            raise CommunityError("Status janji sudah berubah. Muat ulang halaman.", 409)
        return updated[0]

    async def save_appointment_note(self, user_id: str, appointment_id: UUID, doctor_note: str) -> dict:
        await self.require_role(user_id, "doctor")
        row = await self.appointment(user_id, appointment_id)
        if user_id != row["doctor_id"]:
            raise CommunityError("Hanya dokter penanggung jawab yang dapat mencatat ringkasan.", 403)
        if row["status"] not in ("confirmed", "completed"):
            raise CommunityError("Catatan hanya dapat disimpan pada janji terkonfirmasi atau selesai.", 409)
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "doctor_id": f"eq.{user_id}",
        }, {"doctor_note": doctor_note.strip(), "updated_at": datetime.now(timezone.utc).isoformat()})
        if not updated:
            raise CommunityError("Janji tidak ditemukan.", 404)
        return updated[0]


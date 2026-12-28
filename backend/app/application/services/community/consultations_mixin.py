from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

from app.application.ports.community_store import StoreRequestError
from .chat_policy import CHAT_OPENING_STATUSES, appointment_opens_chat, is_doctor_member
from .consultation_notes import hide_unshared_note
from .no_show_rule import is_no_show
from .slot_window import validate_slot_window
from .constants import (
    MAX_SLOTS_PER_REQUEST,
    validate_slot_options,
    CommunityError,
)

class CommunityConsultationsMixin:
    async def _pair_doctor(self, actor: str, other: str) -> str | None:
        """Id dokter bila tepat satu dari dua anggota adalah dokter; selain itu None."""
        members = await self.db.get("community_members", {
            "user_id": f"in.({actor},{other})", "select": "user_id,role,doctor_status", "limit": 2,
        })
        doctors = [member["user_id"] for member in members if is_doctor_member(member)]
        return doctors[0] if len(doctors) == 1 else None

    async def is_doctor_pair(self, actor: str, other: str) -> bool:
        self.ready()
        return await self._pair_doctor(actor, other) is not None

    async def chat_allowed(self, actor: str, other: str) -> bool:
        """Chat dengan dokter hanya terbuka lewat janji; pasangan tanpa dokter, atau dua dokter, bebas."""
        self.ready()
        doctor_id = await self._pair_doctor(actor, other)
        if doctor_id is None:
            return True
        patient_id = other if doctor_id == actor else actor
        appointments = await self.db.get("consultation_appointments", {
            "doctor_id": f"eq.{doctor_id}", "patient_id": f"eq.{patient_id}",
            "status": f"in.({','.join(CHAT_OPENING_STATUSES)})", "select": "slot_id,status", "limit": 100,
        })
        if not appointments:
            return False
        slots = await self.db.get("doctor_slots", {
            "id": f"in.({','.join(row['slot_id'] for row in appointments)})",
            "select": "id,ends_at", "limit": 100,
        })
        ends_at = {row["id"]: row["ends_at"] for row in slots}
        now = datetime.now(timezone.utc)
        return any(
            row["slot_id"] in ends_at and appointment_opens_chat(
                row["status"], ends_at[row["slot_id"]], now, actor_is_doctor=doctor_id == actor,
            )
            for row in appointments
        )

    async def next_slot_by_doctor(self, doctor_ids: list[str]) -> dict[str, str]:
        """Waktu mulai slot terbuka terdekat yang belum dipesan, per dokter (dokter tanpa slot tidak muncul).

        Satu query untuk semua dokter; dibatasi 500 slot terdekat agar permintaan tetap ringan.
        """
        if not doctor_ids:
            return {}
        slots = await self.db.get("doctor_slots", {
            "doctor_id": f"in.({','.join(doctor_ids)})", "is_open": "eq.true",
            "starts_at": f"gt.{datetime.now(timezone.utc).isoformat()}",
            "select": "id,doctor_id,starts_at", "order": "starts_at.asc", "limit": 500,
        })
        if not slots:
            return {}
        active = await self.db.get("consultation_appointments", {
            "slot_id": f"in.({','.join(row['id'] for row in slots)})",
            "status": "in.(requested,confirmed)", "select": "slot_id", "limit": 500,
        })
        booked_ids = {row["slot_id"] for row in active}
        earliest: dict[str, str] = {}
        for slot in slots:
            current = earliest.get(slot["doctor_id"])
            if slot["id"] not in booked_ids and (current is None or slot["starts_at"] < current):
                earliest[slot["doctor_id"]] = slot["starts_at"]
        return earliest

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

    async def create_slot(
        self, doctor_id: str, start: datetime, *,
        duration_minutes: int = 20, kind: str = "video", location: str = "",
    ) -> dict:
        rows = await self.create_slots(
            doctor_id, [start], duration_minutes=duration_minutes, kind=kind, location=location,
        )
        return rows[0]

    async def create_slots(
        self, doctor_id: str, starts: list[datetime], *,
        duration_minutes: int, kind: str, location: str,
    ) -> list[dict]:
        await self.require_role(doctor_id, "doctor")
        await self.limit(doctor_id, "slot", 100)
        validate_slot_options(duration_minutes, kind, location)
        now = datetime.now(timezone.utc)
        utc_starts = sorted({start.astimezone(timezone.utc) for start in starts})
        if not utc_starts or len(utc_starts) > MAX_SLOTS_PER_REQUEST:
            raise CommunityError(f"Pilih 1 sampai {MAX_SLOTS_PER_REQUEST} jadwal sekaligus.")
        validate_slot_window(utc_starts[0], utc_starts[-1], now)
        length = timedelta(minutes=duration_minutes)
        if any(a + length > b for a, b in zip(utc_starts, utc_starts[1:])):
            raise CommunityError("Ada jadwal yang saling bertumpuk. Atur ulang jam atau durasinya.", 409)
        try:
            return await self.db.post("doctor_slots", [{
                "doctor_id": doctor_id, "starts_at": start.isoformat(),
                "ends_at": (start + length).isoformat(), "kind": kind, "location": location.strip(),
            } for start in utc_starts])
        except StoreRequestError as exc:
            if exc.status_code in (409, 400):
                raise CommunityError("Jadwal bentrok dengan jadwal Anda yang sudah ada.", 409) from exc
            raise

    async def my_slots(self, doctor_id: str) -> list[dict]:
        """Seluruh jadwal mendatang milik dokter beserta status pemesanannya (untuk kalender)."""
        await self.require_role(doctor_id, "doctor")
        slots = await self.db.get("doctor_slots", {
            "doctor_id": f"eq.{doctor_id}", "is_open": "eq.true",
            "starts_at": f"gt.{(datetime.now(timezone.utc) - timedelta(days=1)).isoformat()}",
            "order": "starts_at.asc", "limit": 300,
        })
        if not slots:
            return []
        active = await self.db.get("consultation_appointments", {
            "slot_id": f"in.({','.join(row['id'] for row in slots)})",
            "status": "in.(requested,confirmed)", "select": "id,slot_id,status", "limit": 300,
        })
        by_slot = {row["slot_id"]: row for row in active}
        return [{
            **slot,
            "appointment_id": by_slot.get(slot["id"], {}).get("id"),
            "booking_status": by_slot.get(slot["id"], {}).get("status"),
        } for slot in slots]

    async def update_slot(
        self, doctor_id: str, slot_id: UUID, start: datetime, *,
        duration_minutes: int, kind: str, location: str,
    ) -> dict:
        """Ubah waktu, durasi, jenis, atau lokasi jadwal yang masih terbuka dan belum dipesan."""
        await self.require_role(doctor_id, "doctor")
        await self.limit(doctor_id, "slot", 100)
        validate_slot_options(duration_minutes, kind, location)
        now = datetime.now(timezone.utc)
        start_utc = start.astimezone(timezone.utc)
        validate_slot_window(start_utc, start_utc, now)
        owned = await self.db.get("doctor_slots", {
            "id": f"eq.{slot_id}", "doctor_id": f"eq.{doctor_id}", "is_open": "eq.true", "limit": 1,
        })
        if not owned:
            raise CommunityError("Jadwal tidak ditemukan atau sudah ditutup.", 404)
        active = await self.db.get("consultation_appointments", {
            "slot_id": f"eq.{slot_id}", "status": "in.(requested,confirmed)", "select": "id", "limit": 1,
        })
        if active:
            raise CommunityError("Jadwal sudah dipesan. Proses janji terlebih dahulu.", 409)
        end_utc = start_utc + timedelta(minutes=duration_minutes)
        try:
            updated = await self.db.patch(
                "doctor_slots",
                {"id": f"eq.{slot_id}", "doctor_id": f"eq.{doctor_id}", "is_open": "eq.true"},
                {"starts_at": start_utc.isoformat(), "ends_at": end_utc.isoformat(),
                 "kind": kind, "location": location.strip()},
            )
        except StoreRequestError as exc:
            if exc.status_code in (409, 400):
                raise CommunityError("Jadwal bentrok dengan jadwal Anda yang sudah ada.", 409) from exc
            raise
        if not updated:
            raise CommunityError("Jadwal tidak ditemukan atau sudah ditutup.", 404)
        return updated[0]

    async def close_slot(self, doctor_id: str, slot_id: UUID) -> None:
        await self.require_role(doctor_id, "doctor")
        try:
            closed = await self.db.rpc("close_community_doctor_slot", {
                "p_doctor": doctor_id, "p_slot": str(slot_id),
            })
        except StoreRequestError as exc:
            if exc.status_code == 400:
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
        except StoreRequestError as exc:
            if exc.status_code == 409:
                raise CommunityError("Jadwal baru saja dipesan. Pilih waktu lain.", 409) from exc
            if exc.status_code == 400:
                raise CommunityError("Jadwal atau kuota bulan ini sudah tidak tersedia.", 409) from exc
            raise
        return booked[0] if isinstance(booked, list) else booked

    async def close_if_no_show(self, row: dict) -> dict:
        """Tutup janji bila pasien tidak masuk 5 menit setelah mulai; `row` memuat `doctor_slots`."""
        slot = row.get("doctor_slots") or {}
        if not is_no_show(row["status"], slot.get("starts_at"), row.get("patient_joined_at"), datetime.now(timezone.utc)):
            return row
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{row['id']}", "status": "eq.confirmed",
        }, {"status": "no_show", "updated_at": datetime.now(timezone.utc).isoformat()})
        return {**row, "status": "no_show"} if updated else row

    async def _medical_names(self, members: dict[str, dict], patient_ids: set[str]) -> dict[str, str]:
        """Nama dari profil medis untuk pasien yang belum mengganti nama komunitas bawaan ("Anggota xxxx")."""
        unnamed = sorted(uid for uid in patient_ids if str(members.get(uid, {}).get("display_name") or "Anggota ").startswith("Anggota "))
        if not unnamed:
            return {}
        rows = await self.db.get("profiles", {"id": f"in.({','.join(unnamed)})", "select": "id,full_name"})
        return {r["id"]: r["full_name"].strip() for r in rows if isinstance(r.get("full_name"), str) and r["full_name"].strip()}

    async def appointments(self, user_id: str) -> list[dict]:
        member = await self.member(user_id)
        field = "doctor_id" if member["role"] == "doctor" else "patient_id"
        rows = await self.db.get("consultation_appointments", {
            field: f"eq.{user_id}", "order": "created_at.desc", "limit": 100,
            "select": "id,slot_id,patient_id,doctor_id,status,note,doctor_note,doctor_note_shared,doctor_note_shared_at,patient_note_saved_at,created_at,patient_joined_at,doctor_slots(starts_at,ends_at,kind,location)",
        })
        if not rows:
            return []
        rows = [hide_unshared_note(await self.close_if_no_show(row), user_id) for row in rows]
        participant_ids = sorted({r["patient_id"] for r in rows} | {r["doctor_id"] for r in rows})
        people = await self.db.get("community_members", {
            "user_id": f"in.({','.join(participant_ids)})",
            "select": "user_id,display_name,specialty",
        })
        names = {p["user_id"]: p for p in people}
        fallback = await self._medical_names(names, {r["patient_id"] for r in rows})
        for row in rows:
            patient = names.get(row["patient_id"], {})
            doctor = names.get(row["doctor_id"], {})
            row["patient_name"] = fallback.get(row["patient_id"]) or patient.get("display_name") or "Pasien"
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
            "select": "id,slot_id,patient_id,doctor_id,status,note,doctor_note,doctor_note_shared,doctor_note_shared_at,patient_note_saved_at,daily_room_name,daily_room_expires_at,created_at,patient_joined_at,doctor_slots(starts_at,ends_at,kind,location)",
            "limit": 1,
        })
        if not rows:
            raise CommunityError("Janji tidak ditemukan.", 404)
        row = await self.close_if_no_show(rows[0])
        if user_id not in (row["doctor_id"], row["patient_id"]):
            raise CommunityError("Janji ini bukan milik akun Anda.", 403)
        row = hide_unshared_note(row, user_id)
        people = await self.db.get("community_members", {
            "user_id": f"in.({row['patient_id']},{row['doctor_id']})",
            "select": "user_id,display_name,specialty",
        })
        names = {p["user_id"]: p for p in people}
        patient = names.get(row["patient_id"], {})
        doctor = names.get(row["doctor_id"], {})
        fallback = await self._medical_names(names, {row["patient_id"]})
        row["patient_name"] = fallback.get(row["patient_id"]) or patient.get("display_name") or "Pasien"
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
        return hide_unshared_note(updated[0], user_id)

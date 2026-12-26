"""Catatan klinis konsultasi: dokter menulis, memilih membagikan, pasien menyimpan."""

from __future__ import annotations

from datetime import datetime, timezone
from uuid import UUID

from .constants import CommunityError

NOTE_FIELDS = "doctor_note,doctor_note_shared,doctor_note_shared_at,patient_note_saved_at"


def hide_unshared_note(row: dict, viewer_id: str) -> dict:
    """Pasien hanya melihat catatan dokter bila dokter membagikannya."""
    if viewer_id == row.get("doctor_id") or row.get("doctor_note_shared"):
        return row
    return {**row, "doctor_note": "", "patient_note_saved_at": None}


class ConsultationNotesMixin:
    async def save_appointment_note(
        self, user_id: str, appointment_id: UUID, doctor_note: str, share_with_patient: bool | None = None,
    ) -> dict:
        await self.require_role(user_id, "doctor")
        row = await self.appointment(user_id, appointment_id)
        if user_id != row["doctor_id"]:
            raise CommunityError("Hanya dokter penanggung jawab yang dapat mencatat ringkasan.", 403)
        if row["status"] not in ("confirmed", "completed"):
            raise CommunityError("Catatan hanya dapat disimpan pada janji terkonfirmasi atau selesai.", 409)
        note = doctor_note.strip()
        if share_with_patient is None:  # klien lama: status berbagi tidak diubah
            share_with_patient = bool(row.get("doctor_note_shared")) and bool(note)
        if share_with_patient and not note:
            raise CommunityError("Tulis catatan dulu sebelum membagikannya ke pasien.", 422)
        now = datetime.now(timezone.utc).isoformat()
        changes: dict = {"doctor_note": note, "doctor_note_shared": share_with_patient, "updated_at": now}
        if share_with_patient and not row.get("doctor_note_shared"):
            changes["doctor_note_shared_at"] = now
        if not share_with_patient:
            changes.update({"doctor_note_shared_at": None, "patient_note_saved_at": None})
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "doctor_id": f"eq.{user_id}",
        }, changes)
        if not updated:
            raise CommunityError("Janji tidak ditemukan.", 404)
        return updated[0]

    async def save_note_for_patient(self, user_id: str, appointment_id: UUID, saved: bool) -> dict:
        row = await self.appointment(user_id, appointment_id)
        if user_id != row["patient_id"]:
            raise CommunityError("Hanya pasien yang dapat menyimpan hasil konsultasi.", 403)
        if not row.get("doctor_note_shared") or not (row.get("doctor_note") or "").strip():
            raise CommunityError("Dokter belum membagikan catatan konsultasi ini.", 409)
        updated = await self.db.patch("consultation_appointments", {
            "id": f"eq.{appointment_id}", "patient_id": f"eq.{user_id}",
        }, {"patient_note_saved_at": datetime.now(timezone.utc).isoformat() if saved else None})
        if not updated:
            raise CommunityError("Janji tidak ditemukan.", 404)
        return updated[0]

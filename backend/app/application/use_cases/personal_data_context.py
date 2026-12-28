"""Membaca data pribadi pengguna (profil, pengingat, SOAP, pengukuran) hanya bila pesan chat memintanya.

Tidak ada pembacaan implisit: tanpa permintaan di pesan, tidak ada data pribadi yang dikirim ke AI.
NIK, telepon, alamat, dan kontak darurat tidak pernah disertakan. Kegagalan satu sumber tidak
menggagalkan chat; sumber itu hanya dicatat "tidak dapat dimuat".
"""

from __future__ import annotations

import logging
from datetime import date, datetime, timedelta, timezone
from typing import Any, Optional

from app.application.use_cases.personal_scan_context import scan_block
from app.application.use_cases.soap_chat_context.budget import clip
from app.application.use_cases.soap_chat_context.sections import soap_context_text
from app.domain.services.personal_data_intent import (
    MEASUREMENTS, PROFILE, REMINDERS, SCANS, SOAP, detect_personal_topics, mentioned_date, message_keywords,
)

logger = logging.getLogger(__name__)

_WIB = timezone(timedelta(hours=7))
_TOTAL_LIMIT = 10000
_SOAP_DETAIL_LIMIT = 5000


def _age(birth: Optional[str], today: date) -> Optional[int]:
    try:
        born = date.fromisoformat(birth or "")
    except ValueError:
        return None
    return today.year - born.year - ((today.month, today.day) < (born.month, born.day))


def _profile_block(profile: dict[str, Any], today: date) -> str:
    gender = {"male": "laki-laki", "female": "perempuan"}.get(str(profile.get("gender") or "").lower(), "")
    parts = [
        f"Nama: {profile['full_name']}" if profile.get("full_name") else "",
        f"Usia: {_age(profile.get('birth_date'), today)} tahun" if _age(profile.get("birth_date"), today) is not None else "",
        f"Jenis kelamin: {gender}" if gender else "",
        f"Alergi: {', '.join(profile['allergies'])}" if profile.get("allergies") else "",
        f"Penyakit kronis: {', '.join(profile['chronic_conditions'])}" if profile.get("chronic_conditions") else "",
        f"Obat rutin: {', '.join(profile['regular_medications'])}" if profile.get("regular_medications") else "",
    ]
    lines = [p for p in parts if p]
    if not lines:
        return "PROFIL PENGGUNA: belum diisi di Pengaturan."
    return "PROFIL PENGGUNA (dari Pengaturan):\n" + "\n".join(f"- {p}" for p in lines)


def _reminder_block(reminders: list, logs: list, today: date) -> str:
    if not reminders:
        return "PENGINGAT AKTIF: tidak ada pengingat aktif."
    names = {r.id: r.title for r in reminders}
    lines = [
        f"- {r.title}: jam {', '.join(r.scheduled_times) or '-'}"
        + (f" ({r.dosage_instructions})" if r.dosage_instructions else "")
        for r in reminders
    ]
    done = [
        f"- {names.get(log.reminder_id, 'pengingat')} jam {log.scheduled_time}: "
        + {"taken": "SUDAH diminum", "skipped": "dilewati", "snoozed": "ditunda"}.get(getattr(log.action, "value", log.action), "dicatat")
        for log in logs
        if log.recorded_at[:10] == today.isoformat()
    ]
    block = "PENGINGAT AKTIF:\n" + "\n".join(lines)
    block += "\nCATATAN HARI INI:\n" + ("\n".join(done) if done else "- belum ada dosis yang dicatat hari ini.")
    return block


def _record_day(record: Any) -> str:
    return str(record.created_at)[:10]


def _pick_soap(records: list, message: str, today: date) -> Any:
    target = mentioned_date(message, today)
    words = message_keywords(message)
    best, best_score = records[0], -1
    for record in records:
        hay = (soap_context_text(record) + " " + record.record_number).lower()
        score = sum(2 for w in words if w in hay) + (4 if target and _record_day(record) == target.isoformat() else 0)
        if score > best_score:
            best, best_score = record, score
    return best


def _soap_block(records: list, message: str, today: date) -> str:
    if not records:
        return "REKAM SOAP: belum ada rekam SOAP tersimpan."
    index = [
        f"- {r.record_number} ({_record_day(r)}): {clip(r.subjective.chief_complaint or r.unified_summary, 90)}"
        for r in records[:8]
    ]
    chosen = _pick_soap(records, message, today)
    detail = clip(soap_context_text(chosen), _SOAP_DETAIL_LIMIT)
    return (
        "DAFTAR REKAM SOAP TERBARU:\n" + "\n".join(index)
        + f"\n\nISI REKAM YANG PALING SESUAI ({chosen.record_number}, {_record_day(chosen)}):\n{detail}"
    )


def _measurement_block(rows: list[dict[str, Any]]) -> str:
    if not rows:
        return "HASIL PENGUKURAN: belum ada hasil tersimpan."
    lines = []
    for row in rows[:12]:
        result = row.get("result") or {}
        facts = "; ".join(f"{k}: {v}" for k, v in result.items() if v not in (None, "", [], {}) and not isinstance(v, (dict, list)))
        lines.append(f"- {str(row.get('measured_at'))[:16]} {row.get('instrument_id')}: {clip(facts, 160)}")
    return "HASIL PENGUKURAN TERBARU:\n" + "\n".join(lines)


class LoadPersonalDataContextUseCase:
    def __init__(self, soap_repo: Any, reminder_repo: Any = None, now=lambda: datetime.now(_WIB)) -> None:
        self._soap_repo = soap_repo
        self._reminder_repo = reminder_repo
        self._now = now

    async def execute(self, user_id: str, message: str) -> Optional[str]:
        topics = detect_personal_topics(message)
        if not topics:
            return None
        today = self._now().date()
        blocks = [await self._safe(t, user_id, message, today) for t in (PROFILE, REMINDERS, SOAP, SCANS, MEASUREMENTS) if t in topics]
        return clip("\n\n".join(blocks), _TOTAL_LIMIT)

    async def _safe(self, topic: str, user_id: str, message: str, today: date) -> str:
        try:
            return await self._load(topic, user_id, message, today)
        except Exception as exc:  # noqa: BLE001 - satu sumber gagal tidak boleh menggagalkan chat
            logger.warning("Data pribadi %s tidak dapat dimuat untuk chat (%s).", topic, type(exc).__name__)
            return f"DATA {topic.upper()}: tidak dapat dimuat saat ini."

    async def _load(self, topic: str, user_id: str, message: str, today: date) -> str:
        if topic == PROFILE:
            return _profile_block(await self._soap_repo.get_patient_profile(user_id), today)
        if topic == REMINDERS:
            if self._reminder_repo is None:
                return "PENGINGAT: tidak dapat dimuat saat ini."
            reminders = await self._reminder_repo.get_active_reminders(user_id)
            logs = await self._reminder_repo.get_adherence_history(user_id)
            return _reminder_block(reminders, logs, today)
        if topic == SOAP:
            return _soap_block(await self._soap_repo.list_soap_records(user_id, 30), message, today)
        if topic == SCANS:
            return await scan_block(self._soap_repo, user_id)
        return _measurement_block(await self._soap_repo.get_patient_measurements(user_id, 12))

from dataclasses import replace
from datetime import datetime, timezone
from typing import List, Optional
from app.domain.entities.patient_reminder import (
    PatientReminder,
    PatientAdherenceLog,
    ReminderType,
    AdherenceAction,
    ReminderSource,
)
from app.application.dtos.reminder_dtos import (
    AdherenceLogItemDTO,
    ReminderItemDTO,
    ReminderSyncBatchInput,
    ReminderSyncOutput,
)
from app.application.ports.dose_repository import DoseRepository
from app.domain.repositories.base_reminder_repository import BaseReminderRepository
from app.domain.services.reminder_conflict_rules import clamp_to_now, is_stale_write, parse_instant


def _to_domain_reminder(patient_id: str, r: ReminderItemDTO) -> PatientReminder:
    return PatientReminder(
        id=r.id,
        patient_id=patient_id,
        title=r.title.strip(),
        reminder_type=ReminderType(r.reminder_type),
        dosage_instructions=r.dosage_instructions,
        scheduled_times=r.scheduled_times,
        start_date=r.start_date,
        end_date=r.end_date,
        is_active=r.is_active,
        source=ReminderSource(r.source),
        updated_at=r.updated_at,
    )


def _to_domain_log(patient_id: str, log_item: AdherenceLogItemDTO) -> PatientAdherenceLog:
    return PatientAdherenceLog(
        id=log_item.id,
        reminder_id=log_item.reminder_id,
        patient_id=patient_id,
        scheduled_time=log_item.scheduled_time,
        recorded_at=log_item.recorded_at,
        action=AdherenceAction(log_item.action),
    )


def _taken_dose_slot(request_log: AdherenceLogItemDTO, log: PatientAdherenceLog) -> Optional[tuple]:
    """(slot_date, slot_time, recorded_at) for an imported TAKEN log, or None when unparseable."""
    try:
        recorded = datetime.fromisoformat(log.recorded_at.replace("Z", "+00:00"))
        if request_log.scheduled_date:
            slot_date = request_log.scheduled_date
            slot_time = request_log.scheduled_time[:5]
        else:
            scheduled = datetime.fromisoformat(log.scheduled_time.replace("Z", "+00:00"))
            slot_date = scheduled.date()
            slot_time = scheduled.strftime("%H:%M")
    except (ValueError, TypeError):
        return None
    return slot_date, slot_time, recorded


def _to_dto(item: PatientReminder) -> ReminderItemDTO:
    return ReminderItemDTO(
        id=item.id,
        title=item.title,
        reminder_type=item.reminder_type.value,
        dosage_instructions=item.dosage_instructions,
        scheduled_times=item.scheduled_times,
        start_date=item.start_date,
        end_date=item.end_date,
        is_active=item.is_active,
        source=item.source.value,
        updated_at=item.updated_at,
    )


class SyncPatientRemindersUseCase:
    """
    Fat Use Case: Orkestrasi sinkronisasi jadwal pengingat offline-first & log kepatuhan pasien.
    """

    def __init__(self, reminder_repo: BaseReminderRepository, dose_repo: Optional[DoseRepository] = None):
        self._repo = reminder_repo
        self._dose_repo = dose_repo

    async def _drop_stale(self, patient_id: str, reminders: List[PatientReminder]) -> List[PatientReminder]:
        if not reminders:
            return reminders
        stored = await self._repo.get_reminder_updated_at(patient_id, [item.id for item in reminders])
        now = datetime.now(timezone.utc)
        fresh: List[PatientReminder] = []
        for item in reminders:
            if item.id in stored and is_stale_write(item.updated_at, stored[item.id]):
                continue
            sent = parse_instant(item.updated_at)
            if sent is not None and sent > now:  # jam perangkat melenceng ke masa depan
                item = replace(item, updated_at=clamp_to_now(sent, now).isoformat())
            fresh.append(item)
        return fresh

    async def execute(self, patient_id: str, request: ReminderSyncBatchInput) -> ReminderSyncOutput:
        # 1. Transform incoming schema to domain entities
        domain_reminders: List[PatientReminder] = [_to_domain_reminder(patient_id, r) for r in request.reminders]
        domain_logs: List[PatientAdherenceLog] = [_to_domain_log(patient_id, item) for item in request.adherence_logs]

        # Salinan basi (mis. web yang belum tahu pengingat sudah dihapus di Android) dibuang
        # agar tidak menghidupkan lagi data yang lebih baru di server.
        domain_reminders = await self._drop_stale(patient_id, domain_reminders)

        # 2. Persist batch to repository
        saved_reminders = await self._repo.upsert_reminders(patient_id, domain_reminders)
        saved_logs = await self._repo.append_adherence_logs(patient_id, domain_logs)
        active_list = await self._repo.get_active_reminders(patient_id)
        medication_ids = {item.id for item in active_list if item.reminder_type == ReminderType.MEDICATION}

        # Legacy/offline logs are imported into the canonical daily slot. A
        # correction is never reversed by a later replay of the same local log.
        for request_log, log in zip(request.adherence_logs, domain_logs) if self._dose_repo else []:
            if log.action != AdherenceAction.TAKEN or log.reminder_id not in medication_ids:
                continue
            slot = _taken_dose_slot(request_log, log)
            if slot is None:
                continue
            slot_date, slot_time, recorded = slot
            await self._dose_repo.set_state(
                patient_id=patient_id, reminder_id=log.reminder_id,
                scheduled_date=slot_date, scheduled_time=slot_time,
                status="taken", source="sync", taken_at=recorded,
            )

        # 3. Fetch latest active reminders for this patient
        # 4. Format response
        active_dtos = [_to_dto(item) for item in active_list]

        now_utc = datetime.now(timezone.utc).isoformat()
        return ReminderSyncOutput(
            status="success",
            synced_reminders_count=len(saved_reminders),
            synced_logs_count=len(saved_logs),
            active_reminders=active_dtos,
            dose_states=await self._dose_repo.list_states(patient_id) if self._dose_repo else [],
            server_time=now_utc,
        )

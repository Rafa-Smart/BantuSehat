from datetime import datetime, timezone
from typing import List, Optional
from app.domain.entities.patient_reminder import (
    PatientReminder,
    PatientAdherenceLog,
    ReminderType,
    AdherenceAction,
    ReminderSource,
)
from app.domain.repositories.base_reminder_repository import BaseReminderRepository
from app.presentation.api.v1.schemas.reminder_schemas import (
    ReminderSyncBatchRequest,
    ReminderSyncResponse,
    ReminderItemSchema,
)

class SyncPatientRemindersUseCase:
    """
    Fat Use Case: Orkestrasi sinkronisasi jadwal pengingat offline-first & log kepatuhan pasien.
    """

    def __init__(self, reminder_repo: BaseReminderRepository):
        self._repo = reminder_repo

    async def execute(self, patient_id: str, request: ReminderSyncBatchRequest) -> ReminderSyncResponse:
        # 1. Transform incoming schema to domain entities
        domain_reminders: List[PatientReminder] = []
        for r in request.reminders:
            domain_reminders.append(
                PatientReminder(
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
            )

        domain_logs: List[PatientAdherenceLog] = []
        for l in request.adherence_logs:
            domain_logs.append(
                PatientAdherenceLog(
                    id=l.id,
                    reminder_id=l.reminder_id,
                    patient_id=patient_id,
                    scheduled_time=l.scheduled_time,
                    recorded_at=l.recorded_at,
                    action=AdherenceAction(l.action),
                )
            )

        # 2. Persist batch to repository
        saved_reminders = await self._repo.upsert_reminders(patient_id, domain_reminders)
        saved_logs = await self._repo.append_adherence_logs(patient_id, domain_logs)

        # 3. Fetch latest active reminders for this patient
        active_list = await self._repo.get_active_reminders(patient_id)

        # 4. Format response
        active_schemas = [
            ReminderItemSchema(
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
            for item in active_list
        ]

        now_utc = datetime.now(timezone.utc).isoformat()
        return ReminderSyncResponse(
            status="success",
            synced_reminders_count=len(saved_reminders),
            synced_logs_count=len(saved_logs),
            active_reminders=active_schemas,
            server_time=now_utc,
        )

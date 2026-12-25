import asyncio
from dataclasses import replace

from app.application.dtos.reminder_dtos import ReminderItemDTO, ReminderSyncBatchInput
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.domain.entities.patient_reminder import PatientReminder
from app.domain.repositories.base_reminder_repository import BaseReminderRepository

PATIENT = "p-1"
RID = "11111111-1111-4111-8111-111111111111"


class MemoryRepo(BaseReminderRepository):
    def __init__(self):
        self.rows: dict[str, PatientReminder] = {}

    async def upsert_reminders(self, patient_id, reminders):
        for r in reminders:
            self.rows[r.id] = r
        return reminders

    async def get_reminder_updated_at(self, patient_id, ids):
        return {i: self.rows[i].updated_at for i in ids if i in self.rows}

    async def append_adherence_logs(self, patient_id, logs):
        return logs

    async def get_active_reminders(self, patient_id):
        return [r for r in self.rows.values() if r.is_active]

    async def get_adherence_history(self, patient_id, reminder_id=None):
        return []


def _item(active: bool, updated_at: str) -> ReminderItemDTO:
    return ReminderItemDTO(id=RID, title="Paracetamol", scheduled_times=["08:00"], start_date="2026-12-25",
                           is_active=active, updated_at=updated_at)


def _sync(use_case, item):
    return asyncio.run(use_case.execute(PATIENT, ReminderSyncBatchInput(reminders=[item], adherence_logs=[])))


def test_stale_active_copy_does_not_revive_a_reminder_deleted_on_another_device():
    use_case = SyncPatientRemindersUseCase(MemoryRepo())
    _sync(use_case, _item(True, "2026-12-24T08:00:00Z"))
    _sync(use_case, _item(False, "2026-12-24T09:00:00Z"))  # dihapus di Android
    out = _sync(use_case, _item(True, "2026-12-24T08:30:00Z"))  # web masih membawa salinan lama
    assert out.active_reminders == []


def test_newer_edit_still_wins():
    use_case = SyncPatientRemindersUseCase(MemoryRepo())
    _sync(use_case, _item(False, "2026-12-24T09:00:00Z"))
    out = _sync(use_case, _item(True, "2026-12-24T10:00:00Z"))
    assert [r.id for r in out.active_reminders] == [RID]

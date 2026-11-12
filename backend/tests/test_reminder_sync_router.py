import unittest
from typing import List, Optional
from datetime import datetime, timezone
from app.domain.entities.patient_reminder import (
    PatientReminder,
    PatientAdherenceLog,
    ReminderType,
    AdherenceAction,
    ReminderSource,
)
from app.domain.repositories.base_reminder_repository import BaseReminderRepository
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase
from app.presentation.api.v1.schemas.reminder_schemas import (
    ReminderSyncBatchRequest,
    ReminderItemSchema,
    AdherenceLogItemSchema,
)

class FakeReminderRepository(BaseReminderRepository):
    def __init__(self):
        self.reminders: dict[str, List[PatientReminder]] = {}
        self.logs: dict[str, List[PatientAdherenceLog]] = {}

    async def upsert_reminders(self, patient_id: str, reminders: List[PatientReminder]) -> List[PatientReminder]:
        if patient_id not in self.reminders:
            self.reminders[patient_id] = []
        for r in reminders:
            self.reminders[patient_id] = [existing for existing in self.reminders[patient_id] if existing.id != r.id]
            self.reminders[patient_id].append(r)
        return reminders

    async def append_adherence_logs(self, patient_id: str, logs: List[PatientAdherenceLog]) -> List[PatientAdherenceLog]:
        if patient_id not in self.logs:
            self.logs[patient_id] = []
        self.logs[patient_id].extend(logs)
        return logs

    async def get_active_reminders(self, patient_id: str) -> List[PatientReminder]:
        return [r for r in self.reminders.get(patient_id, []) if r.is_active]

    async def get_adherence_history(self, patient_id: str, reminder_id: Optional[str] = None) -> List[PatientAdherenceLog]:
        all_logs = self.logs.get(patient_id, [])
        if reminder_id:
            return [l for l in all_logs if l.reminder_id == reminder_id]
        return all_logs


class ReminderSyncRouterTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.repo = FakeReminderRepository()
        self.use_case = SyncPatientRemindersUseCase(self.repo)
        self.patient_a = "70e0c76d-bac4-42ef-9dc1-98e63c66ae52"
        self.patient_b = "81f1d87e-cad5-53fa-0ed2-09f74d77bf63"

    async def test_sync_empty_payload_returns_success_and_server_time(self):
        request = ReminderSyncBatchRequest()
        res = await self.use_case.execute(self.patient_a, request)

        self.assertEqual(res.status, "success")
        self.assertEqual(res.synced_reminders_count, 0)
        self.assertEqual(res.synced_logs_count, 0)
        self.assertEqual(res.active_reminders, [])
        self.assertTrue(res.server_time)

    async def test_sync_upserts_medication_and_wound_reminders(self):
        request = ReminderSyncBatchRequest(
            reminders=[
                ReminderItemSchema(
                    id="rem-med-001",
                    title="Parasetamol 500mg",
                    reminder_type="medication",
                    dosage_instructions="1 tablet setelah makan",
                    scheduled_times=["07:00", "13:00", "19:00"],
                    start_date="2026-11-12",
                    is_active=True,
                    source="triage_chat",
                ),
                ReminderItemSchema(
                    id="rem-wnd-002",
                    title="Ganti Perban Kasa Steril",
                    reminder_type="wound_care",
                    dosage_instructions="Beri povidone iodine dan balut kasa baru",
                    scheduled_times=["08:00"],
                    start_date="2026-11-12",
                    is_active=True,
                    source="wound_scan",
                ),
            ],
            adherence_logs=[
                AdherenceLogItemSchema(
                    id="log-001",
                    reminder_id="rem-med-001",
                    scheduled_time="07:00",
                    recorded_at="2026-11-12T07:04:12Z",
                    action="taken",
                )
            ]
        )

        res = await self.use_case.execute(self.patient_a, request)
        self.assertEqual(res.status, "success")
        self.assertEqual(res.synced_reminders_count, 2)
        self.assertEqual(res.synced_logs_count, 1)
        self.assertEqual(len(res.active_reminders), 2)

        # Check stored in repo
        active_in_repo = await self.repo.get_active_reminders(self.patient_a)
        self.assertEqual(len(active_in_repo), 2)
        logs_in_repo = await self.repo.get_adherence_history(self.patient_a)
        self.assertEqual(len(logs_in_repo), 1)
        self.assertEqual(logs_in_repo[0].action, AdherenceAction.TAKEN)

    async def test_tenant_isolation_patient_cannot_see_other_patient_reminders(self):
        # Patient A syncs a reminder
        await self.use_case.execute(
            self.patient_a,
            ReminderSyncBatchRequest(
                reminders=[
                    ReminderItemSchema(
                        id="rem-a",
                        title="Amoksisilin",
                        reminder_type="medication",
                        scheduled_times=["08:00"],
                        start_date="2026-11-12",
                        is_active=True,
                    )
                ]
            )
        )

        # Patient B syncs with empty payload
        res_b = await self.use_case.execute(self.patient_b, ReminderSyncBatchRequest())
        self.assertEqual(len(res_b.active_reminders), 0, "Patient B must NOT see Patient A's reminders")

    async def test_upsert_idempotency_and_update(self):
        # First sync
        await self.use_case.execute(
            self.patient_a,
            ReminderSyncBatchRequest(
                reminders=[
                    ReminderItemSchema(
                        id="rem-001",
                        title="Oralit",
                        reminder_type="medication",
                        scheduled_times=["08:00"],
                        start_date="2026-11-12",
                        is_active=True,
                    )
                ]
            )
        )

        # Update same ID to inactive
        res = await self.use_case.execute(
            self.patient_a,
            ReminderSyncBatchRequest(
                reminders=[
                    ReminderItemSchema(
                        id="rem-001",
                        title="Oralit",
                        reminder_type="medication",
                        scheduled_times=["08:00"],
                        start_date="2026-11-12",
                        is_active=False,
                    )
                ]
            )
        )
        self.assertEqual(res.synced_reminders_count, 1)
        self.assertEqual(len(res.active_reminders), 0, "Inactive reminder should not be in active list")


if __name__ == "__main__":
    unittest.main()

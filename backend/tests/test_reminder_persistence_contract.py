import unittest

from app.core.errors import ThirdPartyServiceError
from app.domain.entities.patient_reminder import PatientReminder, ReminderType
from app.infrastructure.database.supabase_reminder_repository import SupabaseReminderRepository


class FakeClient:
    is_configured = True

    def __init__(self, fail=False):
        self.fail = fail
        self.calls = []

    async def upsert(self, table, payload):
        self.calls.append((table, payload))
        if self.fail:
            raise RuntimeError("database unavailable")
        return [payload]

    async def get(self, table, params):
        return []


class ReminderPersistenceContractTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.item = PatientReminder(
            id="00000000-0000-0000-0000-000000000001",
            patient_id="00000000-0000-0000-0000-000000000002",
            title="Obat pagi",
            reminder_type=ReminderType.MEDICATION,
            dosage_instructions=None,
            scheduled_times=["08:00"],
            start_date="2026-11-29",
        )

    async def test_sync_uses_upsert_for_repeatable_reminder_ids(self):
        client = FakeClient()
        repo = SupabaseReminderRepository(client)
        await repo.upsert_reminders(self.item.patient_id, [self.item])
        await repo.upsert_reminders(self.item.patient_id, [self.item])
        self.assertEqual([table for table, _ in client.calls], ["patient_reminders"] * 2)

    async def test_database_failure_is_not_reported_as_success(self):
        repo = SupabaseReminderRepository(FakeClient(fail=True))
        with self.assertRaises(ThirdPartyServiceError):
            await repo.upsert_reminders(self.item.patient_id, [self.item])

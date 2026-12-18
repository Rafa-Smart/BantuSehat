"""Pastikan query pengingat SOAP memakai kolom tabel patient_reminders yang nyata."""
import pytest

from app.infrastructure.database.soap_source_reader import SoapSourceReader

REAL_COLUMNS = {
    "id", "patient_id", "title", "reminder_type", "dosage_instructions",
    "scheduled_times", "start_date", "end_date", "is_active", "source",
    "created_at", "updated_at",
}


class _FakeSupabase:
    is_configured = True

    def __init__(self):
        self.calls = []

    async def get(self, table, params):
        self.calls.append((table, params))
        return []


@pytest.mark.asyncio
async def test_reminder_query_only_references_existing_columns():
    supabase = _FakeSupabase()
    reader = SoapSourceReader(supabase, encryptor=None)

    await reader.get_patient_reminders("user-1")

    table, params = supabase.calls[0]
    assert table == "patient_reminders"
    assert params["patient_id"] == "eq.user-1"
    assert params["is_active"] == "eq.true"
    referenced = {p.split(":")[-1] for p in params["select"].split(",")}
    assert referenced <= REAL_COLUMNS
    assert "user_id" not in params and "enabled" not in params
    assert params["select"].split(",")[2] == "type:reminder_type"
    assert params["select"].split(",")[3] == "times:scheduled_times"

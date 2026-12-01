import unittest
from unittest.mock import AsyncMock

from app.domain.entities.doctor_handshake import HandshakeStatus
from app.infrastructure.database.supabase_doctor_handshake_repository import (
    SupabaseDoctorHandshakeRepository,
)


def _row(*, attempts: int, status: str = "pending") -> dict:
    return {
        "id": "session-1",
        "patient_id": "patient-1",
        "pin_hash": "scrypt$hash",
        "pin_salt": "f" * 32,
        "encrypted_soap_payload": {"subjective": "synthetic"},
        "failed_attempts": attempts,
        "prescribed_medications": None,
        "doctor_notes": None,
        "status": status,
        "created_at": "2026-12-01T00:00:00+00:00",
        "expires_at": "2026-12-01T00:10:00+00:00",
    }


class SupabaseDoctorHandshakeRepositoryTests(unittest.IsolatedAsyncioTestCase):
    async def test_failed_pin_compare_and_swap_retries_with_fresh_counter(self):
        client = AsyncMock()
        client.is_configured = True
        client.get = AsyncMock(side_effect=[[_row(attempts=0)], [_row(attempts=1)]])
        client.patch = AsyncMock(side_effect=[[], [_row(attempts=2)]])
        repository = SupabaseDoctorHandshakeRepository(client)

        result = await repository.record_failed_attempt("session-1", 1)

        self.assertEqual(result.failed_attempts, 2)
        self.assertEqual(client.patch.call_args_list[0].args[1]["failed_attempts"], "eq.0")
        self.assertEqual(client.patch.call_args_list[1].args[1]["failed_attempts"], "eq.1")

    async def test_completion_only_updates_a_claimed_session(self):
        client = AsyncMock()
        client.is_configured = True
        client.get = AsyncMock(return_value=[_row(attempts=0, status="claimed")])
        client.patch = AsyncMock(return_value=[_row(attempts=0, status="completed")])
        repository = SupabaseDoctorHandshakeRepository(client)

        await repository.complete_session("session-1", [], "reviewed")

        self.assertEqual(client.patch.call_args.args[1]["status"], "eq.claimed")


if __name__ == "__main__":
    unittest.main()

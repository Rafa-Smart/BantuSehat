import asyncio
import unittest
from dataclasses import replace
from datetime import datetime, timedelta, timezone

from app.application.dtos.handshake_dtos import ClaimHandshakeDTO
from app.application.services.handshake_crypto import generate_salt, hash_pin
from app.application.services.keyed_lock import KeyedLock
from app.application.use_cases import claim_doctor_handshake_session as claim_module
from app.application.use_cases.claim_doctor_handshake_session import (
    MAX_PIN_ATTEMPTS,
    ClaimDoctorHandshakeSessionUseCase,
)
from app.domain.entities.doctor_handshake import DoctorHandshakeSession, HandshakeStatus
from app.domain.repositories.base_doctor_handshake_repository import (
    BaseDoctorHandshakeRepository,
)

CORRECT_PIN = "4821"
SESSION_ID = "11111111-1111-1111-1111-111111111111"


class _LatentRepository(BaseDoctorHandshakeRepository):
    """In-memory repository whose reads yield to the loop, like a network round trip."""

    def __init__(self, session: DoctorHandshakeSession):
        self.session = session

    async def create_session(self, session):
        raise NotImplementedError

    async def get_session_by_id(self, session_id):
        await asyncio.sleep(0)
        return self.session if session_id == self.session.id else None

    async def record_failed_attempt(self, session_id, new_count, auto_burn=False):
        await asyncio.sleep(0)
        status = HandshakeStatus.EXPIRED if auto_burn else self.session.status
        self.session = replace(self.session, failed_attempts=new_count, status=status)
        return self.session

    async def claim_session(self, session_id):
        self.session = replace(self.session, status=HandshakeStatus.CLAIMED)
        return self.session

    async def complete_session(self, *args, **kwargs):
        raise NotImplementedError

    async def mark_expired(self, session_id):
        raise NotImplementedError


def _pending_session() -> DoctorHandshakeSession:
    salt = generate_salt()
    expires = (datetime.now(timezone.utc) + timedelta(minutes=10)).isoformat()
    return DoctorHandshakeSession(
        id=SESSION_ID,
        patient_id="patient-1",
        pin_hash=hash_pin(CORRECT_PIN, salt),
        pin_salt=salt,
        encrypted_soap_payload={"subjective": "demam"},
        expires_at=expires,
    )


class PinLockoutConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    async def test_parallel_guesses_are_evaluated_at_most_max_attempts_times(self):
        repo = _LatentRepository(_pending_session())
        use_case = ClaimDoctorHandshakeSessionUseCase(repo)
        evaluated_pins: list[str] = []
        real_verify = claim_module.verify_pin

        def counting_verify(pin, salt, expected_hash):
            evaluated_pins.append(pin)
            return real_verify(pin, salt, expected_hash)

        wrong_pins = [f"{n:04d}" for n in range(50) if f"{n:04d}" != CORRECT_PIN]
        claim_module.verify_pin = counting_verify
        try:
            results = await asyncio.gather(
                *(
                    use_case.execute(ClaimHandshakeDTO(handshake_id=SESSION_ID, pin=pin))
                    for pin in wrong_pins
                ),
                return_exceptions=True,
            )
        finally:
            claim_module.verify_pin = real_verify

        self.assertTrue(all(isinstance(result, ValueError) for result in results))
        self.assertLessEqual(len(evaluated_pins), MAX_PIN_ATTEMPTS)
        self.assertEqual(repo.session.status, HandshakeStatus.EXPIRED)

    async def test_correct_pin_is_rejected_once_the_session_is_burned(self):
        repo = _LatentRepository(_pending_session())
        use_case = ClaimDoctorHandshakeSessionUseCase(repo)
        guesses = [ClaimHandshakeDTO(handshake_id=SESSION_ID, pin="0000")] * MAX_PIN_ATTEMPTS
        guesses.append(ClaimHandshakeDTO(handshake_id=SESSION_ID, pin=CORRECT_PIN))

        results = await asyncio.gather(
            *(use_case.execute(dto) for dto in guesses), return_exceptions=True
        )

        self.assertTrue(all(isinstance(result, ValueError) for result in results))
        self.assertNotEqual(repo.session.status, HandshakeStatus.CLAIMED)

    async def test_correct_pin_still_claims_a_fresh_session(self):
        repo = _LatentRepository(_pending_session())
        use_case = ClaimDoctorHandshakeSessionUseCase(repo)

        result = await use_case.execute(
            ClaimHandshakeDTO(handshake_id=SESSION_ID, pin=CORRECT_PIN)
        )

        self.assertEqual(result.handshake_id, SESSION_ID)
        self.assertEqual(repo.session.status, HandshakeStatus.CLAIMED)


class KeyedLockTests(unittest.IsolatedAsyncioTestCase):
    async def test_same_key_shares_a_lock_and_different_keys_do_not(self):
        locks = KeyedLock()
        first = locks.for_key("a")

        self.assertIs(first, locks.for_key("a"))
        self.assertIsNot(first, locks.for_key("b"))

    async def test_unreferenced_locks_are_released(self):
        locks = KeyedLock()
        locks.for_key("temporary")

        self.assertEqual(len(locks._locks), 0)


if __name__ == "__main__":
    unittest.main()

import hashlib
import unittest
from datetime import datetime, timedelta, timezone
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.main import app
from app.domain.entities.doctor_handshake import DoctorHandshakeSession, HandshakeStatus
from app.application.dtos.handshake_dtos import (
    ClaimHandshakeDTO,
    CompleteHandshakeDTO,
    CreateHandshakeDTO,
)
from app.application.services.handshake_crypto import (
    generate_numeric_pin,
    generate_salt,
    hash_pin,
    verify_pin,
    generate_session_token,
    verify_session_token,
    sanitize_soap_for_handshake,
)
from app.application.use_cases.create_doctor_handshake_session import CreateDoctorHandshakeSessionUseCase
from app.application.use_cases.claim_doctor_handshake_session import ClaimDoctorHandshakeSessionUseCase
from app.application.use_cases.complete_doctor_handshake_session import CompleteDoctorHandshakeSessionUseCase
from app.application.use_cases.get_doctor_handshake_status import GetDoctorHandshakeStatusUseCase
from app.infrastructure.database.supabase_doctor_handshake_repository import SupabaseDoctorHandshakeRepository
from app.presentation.api.v1.schemas.handshake_schemas import (
    ClaimHandshakeRequest,
    CompleteHandshakeRequest,
)
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.dependencies import (
    get_claim_doctor_handshake_use_case,
    get_complete_doctor_handshake_use_case,
    get_consume_patient_rate_limit_use_case,
    get_create_doctor_handshake_use_case,
    get_doctor_handshake_status_use_case,
)
from unittest.mock import AsyncMock


from app.domain.repositories.base_doctor_handshake_repository import BaseDoctorHandshakeRepository


class _InMemoryDoctorHandshakeRepository(BaseDoctorHandshakeRepository):
    def __init__(self):
        self._store: dict[str, DoctorHandshakeSession] = {}

    async def create_session(self, session: DoctorHandshakeSession) -> DoctorHandshakeSession:
        self._store[session.id] = session
        return session

    async def get_session_by_id(self, session_id: str) -> DoctorHandshakeSession | None:
        return self._store.get(session_id)

    async def record_failed_attempt(
        self, session_id: str, new_count: int, auto_burn: bool = False
    ) -> DoctorHandshakeSession | None:
        existing = self._store.get(session_id)
        if not existing:
            return None
        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=new_count,
            prescribed_medications=existing.prescribed_medications,
            doctor_notes=existing.doctor_notes,
            status=HandshakeStatus.EXPIRED if auto_burn else existing.status,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        self._store[session_id] = updated
        return updated

    async def claim_session(self, session_id: str) -> DoctorHandshakeSession | None:
        existing = self._store.get(session_id)
        if not existing:
            return None
        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=existing.failed_attempts,
            prescribed_medications=existing.prescribed_medications,
            doctor_notes=existing.doctor_notes,
            status=HandshakeStatus.CLAIMED,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        self._store[session_id] = updated
        return updated

    async def complete_session(
        self,
        session_id: str,
        prescribed_medications: list[dict],
        doctor_notes: str | None = None,
    ) -> DoctorHandshakeSession | None:
        existing = self._store.get(session_id)
        if not existing:
            return None
        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=existing.failed_attempts,
            prescribed_medications=prescribed_medications,
            doctor_notes=doctor_notes,
            status=HandshakeStatus.COMPLETED,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        self._store[session_id] = updated
        return updated

    async def mark_expired(self, session_id: str) -> DoctorHandshakeSession | None:
        existing = self._store.get(session_id)
        if not existing:
            return None
        updated = DoctorHandshakeSession(
            id=existing.id,
            patient_id=existing.patient_id,
            pin_hash=existing.pin_hash,
            pin_salt=existing.pin_salt,
            encrypted_soap_payload=existing.encrypted_soap_payload,
            failed_attempts=existing.failed_attempts,
            prescribed_medications=existing.prescribed_medications,
            doctor_notes=existing.doctor_notes,
            status=HandshakeStatus.EXPIRED,
            created_at=existing.created_at,
            expires_at=existing.expires_at,
        )
        self._store[session_id] = updated
        return updated


class DoctorHandshakeTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.repo = _InMemoryDoctorHandshakeRepository()
        self.secret_key = "test-secret-key-traspac-2027"
        self.create_use_case = CreateDoctorHandshakeSessionUseCase(self.repo)
        self.claim_use_case = ClaimDoctorHandshakeSessionUseCase(self.repo)
        self.complete_use_case = CompleteDoctorHandshakeSessionUseCase(self.repo)
        self.status_use_case = GetDoctorHandshakeStatusUseCase(self.repo)

    def test_pin_generation_and_verification(self):
        for _ in range(50):
            pin = generate_numeric_pin(length=4)
            self.assertEqual(len(pin), 4)
            self.assertTrue(pin.isdigit())

        salt = generate_salt()
        hashed = hash_pin("1234", salt)
        self.assertTrue(hashed.startswith("scrypt$"))
        self.assertTrue(verify_pin("1234", salt, hashed))
        self.assertFalse(verify_pin("9999", salt, hashed))

        legacy_hash = hashlib.sha256(f"{salt}:1234".encode()).hexdigest()
        self.assertTrue(verify_pin("1234", salt, legacy_hash))

    def test_session_token_generation_and_tamper_detection(self):
        session_id = "test-session-uuid"
        token = generate_session_token(session_id, self.secret_key)
        self.assertTrue(verify_session_token(token, session_id, self.secret_key))
        # Tampered session id
        self.assertFalse(verify_session_token(token, "other-session-uuid", self.secret_key))
        # Tampered token signature
        self.assertFalse(verify_session_token(f"{session_id}.badsignature", session_id, self.secret_key))

    def test_handshake_request_validation_rejects_invalid_pin_and_schedule(self):
        with self.assertRaises(ValidationError):
            ClaimHandshakeRequest(handshake_id="session", pin="12a4")
        with self.assertRaises(ValidationError):
            CompleteHandshakeRequest(
                handshake_id="session",
                session_token="capability",
                prescribed_medications=[{
                    "medicine_name": "Paracetamol",
                    "dosage": "500 mg",
                    "frequency": "3x sehari",
                    "scheduled_times": ["25:00"],
                }],
            )

    def test_uupdp_sanitization(self):
        raw_bundle = {
            "patient_name": "Ahmad Dahlan",
            "nik": "3171012345678901",
            "phone_number": "081234567890",
            "home_address": "Jl. Sudirman No. 1, Jakarta",
            "subjective": "Nyeri dada menjalar ke lengan kiri",
            "objective": {"blood_pressure": "140/90", "troponin": "abnormal"},
        }
        sanitized = sanitize_soap_for_handshake(raw_bundle)
        self.assertNotIn("nik", sanitized)
        self.assertNotIn("phone_number", sanitized)
        self.assertNotIn("home_address", sanitized)
        self.assertNotIn("patient_name", sanitized)
        self.assertEqual(sanitized["patient_initials"], "A. D.")
        self.assertEqual(sanitized["subjective"], "Nyeri dada menjalar ke lengan kiri")

    def test_sanitization_removes_nested_identifiers_and_unrecognized_fields(self):
        sanitized = sanitize_soap_for_handshake({
            "subjective": "Keluhan",
            "unrecognized_private_blob": "jangan dibagikan",
            "objective": {"vitals": {"blood_pressure": "120/80", "phone_number": "08123"}},
        })
        self.assertNotIn("unrecognized_private_blob", sanitized)
        self.assertNotIn("phone_number", sanitized["objective"]["vitals"])

    async def test_create_and_claim_successful_flow(self):
        create_dto = CreateHandshakeDTO(
            patient_id="patient-uuid-1",
            soap_bundle={
                "patient_name": "Siti Nurhaliza",
                "subjective": "Batuk berdahak 4 hari",
                "objective": {"heart_rate": 82},
            },
        )
        created = await self.create_use_case.execute(create_dto)
        self.assertTrue(created.handshake_id)
        self.assertEqual(len(created.pin), 4)
        self.assertIn(created.handshake_id, created.qr_payload)
        self.assertIn(created.pin, created.qr_payload)

        # Claim with correct PIN
        claim_dto = ClaimHandshakeDTO(
            handshake_id=created.handshake_id,
            pin=created.pin,
        )
        claimed = await self.claim_use_case.execute(claim_dto)
        self.assertEqual(claimed.handshake_id, created.handshake_id)
        self.assertTrue(claimed.session_token)
        self.assertEqual(claimed.soap_bundle["patient_initials"], "S. N.")

        forged_with_old_fallback = generate_session_token(
            created.handshake_id, "medicore-ai-handshake-secret-key-2027"
        )
        with self.assertRaisesRegex(ValueError, "Token sesi dokter"):
            await self.complete_use_case.execute(CompleteHandshakeDTO(
                handshake_id=created.handshake_id,
                session_token=forged_with_old_fallback,
                prescribed_medications=[],
            ))

        # Complete with doctor prescription
        complete_dto = CompleteHandshakeDTO(
            handshake_id=created.handshake_id,
            session_token=claimed.session_token,
            prescribed_medications=[
                {
                    "medicine_name": "Amoxicillin 500mg",
                    "dosage": "500 mg",
                    "frequency": "3x1 sehari sesudah makan",
                    "scheduled_times": ["07:00", "13:00", "19:00"],
                    "duration_days": 5,
                }
            ],
            doctor_notes="Pasien disarankan banyak minum air hangat.",
        )
        completed = await self.complete_use_case.execute(complete_dto)
        self.assertEqual(completed.status, "completed")

        # Verify status endpoint reflects completed
        status_res = await self.status_use_case.execute(created.handshake_id, "patient-uuid-1")
        self.assertEqual(status_res.status, "completed")
        self.assertFalse(status_res.is_expired)
        self.assertEqual(len(status_res.prescribed_medications), 1)

    async def test_anti_bruteforce_auto_burn_after_5_failures(self):
        create_dto = CreateHandshakeDTO(
            patient_id="patient-uuid-2",
            soap_bundle={"subjective": "Demam tinggi"},
        )
        created = await self.create_use_case.execute(create_dto)

        # 4 wrong attempts
        for attempt in range(1, 5):
            claim_dto = ClaimHandshakeDTO(
                handshake_id=created.handshake_id,
                pin="0000" if created.pin != "0000" else "1111",
            )
            with self.assertRaises(ValueError) as ctx:
                await self.claim_use_case.execute(claim_dto)
            expected_left = 5 - attempt
            self.assertIn(f"Sisa percobaan: {expected_left} kali", str(ctx.exception))

        # 5th wrong attempt triggers auto-burn (burn session)
        claim_dto = ClaimHandshakeDTO(
            handshake_id=created.handshake_id,
            pin="9999" if created.pin != "9999" else "8888",
        )
        with self.assertRaises(ValueError) as ctx:
            await self.claim_use_case.execute(claim_dto)
        self.assertIn("dibatalkan", str(ctx.exception))

        # Check that session is now marked expired
        status_res = await self.status_use_case.execute(created.handshake_id, "patient-uuid-2")
        self.assertEqual(status_res.status, "expired")

        # Even with correct PIN, claim is rejected because session is burned
        with self.assertRaises(ValueError) as ctx:
            await self.claim_use_case.execute(
                ClaimHandshakeDTO(handshake_id=created.handshake_id, pin=created.pin)
            )
        self.assertIn("tidak aktif", str(ctx.exception))

    async def test_status_is_only_visible_to_session_owner(self):
        created = await self.create_use_case.execute(CreateHandshakeDTO(
            patient_id="patient-owner",
            soap_bundle={"subjective": "Keluhan rahasia"},
        ))
        with self.assertRaisesRegex(ValueError, "tidak ditemukan"):
            await self.status_use_case.execute(created.handshake_id, "another-patient")

    async def test_expired_session_fails_closed(self):
        past = (datetime.now(timezone.utc) - timedelta(minutes=15)).isoformat()
        salt = generate_salt()
        session = DoctorHandshakeSession(
            id="expired-session-id",
            patient_id="patient-uuid-3",
            pin_hash=hash_pin("5555", salt),
            pin_salt=salt,
            encrypted_soap_payload={"subjective": "Keluhan lama"},
            status=HandshakeStatus.PENDING,
            created_at=past,
            expires_at=past,
        )
        await self.repo.create_session(session)

        # Attempt claim
        with self.assertRaises(ValueError) as ctx:
            await self.claim_use_case.execute(
                ClaimHandshakeDTO(handshake_id="expired-session-id", pin="5555")
            )
        self.assertIn("kedaluwarsa", str(ctx.exception))


class HandshakeRouterApiIntegrationTests(unittest.TestCase):
    def setUp(self):
        self.old_overrides = app.dependency_overrides.copy()
        self.repo = _InMemoryDoctorHandshakeRepository()
        self.secret_key = "test-secret-key-traspac-2027"

        create_uc = CreateDoctorHandshakeSessionUseCase(self.repo)
        claim_uc = ClaimDoctorHandshakeSessionUseCase(self.repo)
        complete_uc = CompleteDoctorHandshakeSessionUseCase(self.repo)
        status_uc = GetDoctorHandshakeStatusUseCase(self.repo)

        rate_limit_mock = AsyncMock()
        rate_limit_mock.execute.return_value = 0
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: rate_limit_mock
        app.dependency_overrides[get_current_user_id] = lambda: "00000000-0000-0000-0000-000000000001"
        app.dependency_overrides[require_patient_consent] = lambda: True
        app.dependency_overrides[get_create_doctor_handshake_use_case] = lambda: create_uc
        app.dependency_overrides[get_claim_doctor_handshake_use_case] = lambda: claim_uc
        app.dependency_overrides[get_complete_doctor_handshake_use_case] = lambda: complete_uc
        app.dependency_overrides[get_doctor_handshake_status_use_case] = lambda: status_uc

        self.client = TestClient(app)

    def tearDown(self):
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.old_overrides)

    def test_full_api_flow(self):
        # 1. Create handshake (authenticated patient)
        create_res = self.client.post(
            "/api/v1/handshake/create",
            json={
                "soap_bundle": {
                    "patient_name": "Rudi Hartono",
                    "subjective": "Sakit kepala berdenyut",
                    "objective": {"vitals": "Normal"},
                }
            },
        )
        self.assertEqual(create_res.status_code, 201)
        data = create_res.json()
        handshake_id = data["handshake_id"]
        pin = data["pin"]
        self.assertEqual(len(pin), 4)
        self.assertTrue(data["web_review_url"].startswith("https://"))
        self.assertIn("#id=", data["web_review_url"])
        self.assertNotIn("?pin=", data["web_review_url"])
        self.assertEqual(data["qr_payload"], data["web_review_url"])

        # 2. Check live status (pending)
        status_res = self.client.get(f"/api/v1/handshake/status/{handshake_id}")
        self.assertEqual(status_res.status_code, 200)
        self.assertEqual(status_res.json()["status"], "pending")

        # 3. Doctor claims session (zero-login) with wrong PIN -> 400
        wrong_claim = self.client.post(
            "/api/v1/handshake/claim",
            json={"handshake_id": handshake_id, "pin": "0000" if pin != "0000" else "1111"},
        )
        self.assertEqual(wrong_claim.status_code, 400)
        self.assertIn("PIN salah", wrong_claim.json()["detail"])

        # 4. Doctor claims session with valid PIN -> 200
        valid_claim = self.client.post(
            "/api/v1/handshake/claim",
            json={"handshake_id": handshake_id, "pin": pin},
        )
        self.assertEqual(valid_claim.status_code, 200)
        claim_data = valid_claim.json()
        session_token = claim_data["session_token"]
        self.assertTrue(session_token)
        self.assertEqual(claim_data["soap_bundle"]["patient_initials"], "R. H.")

        # 5. Doctor completes review and authorizes prescription
        complete_res = self.client.post(
            "/api/v1/handshake/complete",
            json={
                "handshake_id": handshake_id,
                "session_token": session_token,
                "prescribed_medications": [
                    {
                        "medicine_name": "Paracetamol 500mg",
                        "dosage": "500 mg",
                        "frequency": "3x1 tablet sehari",
                        "scheduled_times": ["08:00", "14:00", "20:00"],
                        "duration_days": 3,
                        "notes": "Diminum bila nyeri",
                    }
                ],
                "doctor_notes": "Istirahat cukup dan kurangi screen time.",
            },
        )
        self.assertEqual(complete_res.status_code, 200)
        self.assertEqual(complete_res.json()["status"], "completed")

        # 6. Patient poll status -> completed with prescription
        final_status = self.client.get(f"/api/v1/handshake/status/{handshake_id}")
        self.assertEqual(final_status.status_code, 200)
        final_data = final_status.json()
        self.assertEqual(final_data["status"], "completed")
        self.assertEqual(len(final_data["prescribed_medications"]), 1)
        self.assertEqual(final_data["prescribed_medications"][0]["medicine_name"], "Paracetamol 500mg")

    def test_status_rejects_non_owner(self):
        created = self.client.post(
            "/api/v1/handshake/create",
            json={"soap_bundle": {"subjective": "Sintetis"}},
        )
        handshake_id = created.json()["handshake_id"]
        app.dependency_overrides[get_current_user_id] = lambda: "00000000-0000-0000-0000-000000000002"
        response = self.client.get(f"/api/v1/handshake/status/{handshake_id}")
        self.assertEqual(response.status_code, 404)

    def test_status_requires_patient_authentication(self):
        created = self.client.post(
            "/api/v1/handshake/create",
            json={"soap_bundle": {"subjective": "Sintetis"}},
        )
        handshake_id = created.json()["handshake_id"]
        app.dependency_overrides.pop(get_current_user_id, None)
        response = self.client.get(f"/api/v1/handshake/status/{handshake_id}")
        self.assertEqual(response.status_code, 401)


if __name__ == "__main__":
    unittest.main()

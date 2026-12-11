import unittest
from pathlib import Path

from app.application.use_cases.get_patient_consent import GetPatientConsentUseCase
from app.application.use_cases.record_patient_consent import RecordPatientConsentUseCase
from app.application.use_cases.withdraw_patient_consent import WithdrawPatientConsentUseCase
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.patient_consent import (
    PATIENT_PRIVACY_NOTICE_VERSION,
    PatientConsent,
)
from app.infrastructure.database.supabase_patient_consent_repository import (
    SupabasePatientConsentRepository,
)
from app.presentation.api.v1.routers.privacy_router import (
    ACTIVE_NOTICE,
    RecordPatientConsentRequest,
    get_consent_status,
    record_consent,
    withdraw_consent,
)
from app.presentation.patient_consent_security import require_patient_consent
from fastapi import HTTPException


USER_ID = "70e0c76d-bac4-42ef-9dc1-98e63c66ae52"


class FakeConsentRepository:
    def __init__(self, consent=None):
        self.consent = consent
        self.records = []

    async def get_current_consent(self, user_id, notice_version):
        if self.consent and self.consent.notice_version == notice_version:
            return self.consent
        return None

    async def record_consent(self, user_id, notice_version):
        self.records.append((user_id, notice_version))
        self.consent = PatientConsent(notice_version, "2026-11-11T00:00:00+00:00")
        return self.consent

    async def record_withdrawal(self, user_id, notice_version):
        self.records.append(("withdrawn", user_id, notice_version))
        self.consent = None


class FakeSupabase:
    def __init__(self, rows=None, error=None):
        self.rows = rows or []
        self.error = error
        self.get_args = None
        self.post_args = None

    async def get(self, table, params):
        self.get_args = (table, params)
        if self.error:
            raise self.error
        return self.rows

    async def post(self, table, data):
        self.post_args = (table, data)
        if self.error:
            raise self.error
        return self.rows


class PatientConsentUseCaseTests(unittest.IsolatedAsyncioTestCase):
    def test_active_privacy_notice_covers_medicine_search_processing(self):
        notice = " ".join(section.body for section in ACTIVE_NOTICE.sections)
        self.assertIn("kata kunci pencarian obat", notice)
        self.assertIn("Supabase", notice)
        self.assertIn("penghitung batas pemakaian dikaitkan ke akun", notice)

    async def test_unaccepted_account_has_no_current_consent(self):
        use_case = GetPatientConsentUseCase(FakeConsentRepository())
        self.assertIsNone(await use_case.execute(USER_ID))

    async def test_acceptance_is_versioned_and_idempotent(self):
        repository = FakeConsentRepository()
        use_case = RecordPatientConsentUseCase(repository)
        consent = await use_case.execute(
            USER_ID,
            PATIENT_PRIVACY_NOTICE_VERSION,
            True,
            True,
            True,
        )
        self.assertEqual(consent.notice_version, PATIENT_PRIVACY_NOTICE_VERSION)
        self.assertEqual(repository.records, [(USER_ID, PATIENT_PRIVACY_NOTICE_VERSION)])
        repeated = await use_case.execute(
            USER_ID,
            PATIENT_PRIVACY_NOTICE_VERSION,
            True,
            True,
            True,
        )
        self.assertEqual(repeated, consent)
        self.assertEqual(len(repository.records), 1)

    async def test_missing_acceptance_or_stale_version_is_rejected(self):
        use_case = RecordPatientConsentUseCase(FakeConsentRepository())
        with self.assertRaises(ValueError):
            await use_case.execute(USER_ID, PATIENT_PRIVACY_NOTICE_VERSION, True, False, True)
        with self.assertRaises(ValueError):
            await use_case.execute(USER_ID, "old-version", True, True, True)

    async def test_invalid_user_id_is_rejected_before_repository_access(self):
        repository = FakeConsentRepository()
        use_case = RecordPatientConsentUseCase(repository)
        with self.assertRaises(ValueError):
            await use_case.execute("not-a-user", PATIENT_PRIVACY_NOTICE_VERSION, True, True, True)
        self.assertEqual(repository.records, [])

    async def test_withdrawal_is_recorded_only_for_active_consent(self):
        active = PatientConsent(PATIENT_PRIVACY_NOTICE_VERSION, "2026-11-11T00:00:00Z")
        repository = FakeConsentRepository(consent=active)
        await WithdrawPatientConsentUseCase(repository).execute(USER_ID)
        self.assertEqual(repository.records, [("withdrawn", USER_ID, PATIENT_PRIVACY_NOTICE_VERSION)])
        with self.assertRaises(ValueError):
            await WithdrawPatientConsentUseCase(repository).execute(USER_ID)


class SupabasePatientConsentRepositoryTests(unittest.IsolatedAsyncioTestCase):
    async def test_reads_only_requested_user_and_notice_version(self):
        client = FakeSupabase(rows=[{
            "notice_version": PATIENT_PRIVACY_NOTICE_VERSION,
            "event_type": "accepted",
            "accepted_at": "2026-11-11T00:00:00+00:00",
        }])
        repository = SupabasePatientConsentRepository(client)
        consent = await repository.get_current_consent(USER_ID, PATIENT_PRIVACY_NOTICE_VERSION)
        self.assertEqual(consent.notice_version, PATIENT_PRIVACY_NOTICE_VERSION)
        self.assertEqual(client.get_args[0], "patient_privacy_consents")
        self.assertEqual(client.get_args[1]["user_id"], f"eq.{USER_ID}")
        self.assertEqual(client.get_args[1]["notice_version"], f"eq.{PATIENT_PRIVACY_NOTICE_VERSION}")

    async def test_latest_withdrawal_disables_the_previous_acceptance(self):
        repository = SupabasePatientConsentRepository(FakeSupabase(rows=[{
            "notice_version": PATIENT_PRIVACY_NOTICE_VERSION,
            "event_type": "withdrawn",
            "accepted_at": "2026-11-11T00:01:00+00:00",
        }]))
        self.assertIsNone(await repository.get_current_consent(USER_ID, PATIENT_PRIVACY_NOTICE_VERSION))

    async def test_appends_acceptance_event_and_requires_database_timestamp(self):
        client = FakeSupabase(rows=[{
            "notice_version": PATIENT_PRIVACY_NOTICE_VERSION,
            "event_type": "accepted",
            "accepted_at": "2026-11-11T00:00:00+00:00",
        }])
        repository = SupabasePatientConsentRepository(client)
        consent = await repository.record_consent(USER_ID, PATIENT_PRIVACY_NOTICE_VERSION)
        self.assertEqual(consent.notice_version, PATIENT_PRIVACY_NOTICE_VERSION)
        self.assertTrue(client.post_args[1]["privacy_notice_accepted"])
        self.assertTrue(client.post_args[1]["health_data_processing_accepted"])
        self.assertTrue(client.post_args[1]["ai_processing_acknowledged"])

        with self.assertRaises(ThirdPartyServiceError):
            await SupabasePatientConsentRepository(FakeSupabase(rows=[])).record_consent(
                USER_ID, PATIENT_PRIVACY_NOTICE_VERSION
            )

    async def test_database_failure_fails_closed(self):
        repository = SupabasePatientConsentRepository(FakeSupabase(error=RuntimeError("offline")))
        with self.assertRaises(ThirdPartyServiceError):
            await repository.get_current_consent(USER_ID, PATIENT_PRIVACY_NOTICE_VERSION)

    async def test_persists_withdrawal_event(self):
        client = FakeSupabase(rows=[{"event_type": "withdrawn"}])
        await SupabasePatientConsentRepository(client).record_withdrawal(
            USER_ID, PATIENT_PRIVACY_NOTICE_VERSION
        )
        self.assertEqual(client.post_args[1]["event_type"], "withdrawn")


class PatientConsentMigrationTests(unittest.TestCase):
    def test_migration_is_private_immutable_and_cascades_on_account_deletion(self):
        root = Path(__file__).resolve().parents[2]
        sql = (root / "scripts/migration_patient_privacy_consents.sql").read_text()
        for field in (
            "privacy_notice_accepted", "health_data_processing_accepted",
            "ai_processing_acknowledged", "accepted_at",
        ):
            self.assertIn(field, sql)
        self.assertIn("references auth.users(id) on delete cascade", sql)
        self.assertIn("alter table public.patient_privacy_consents enable row level security", sql)
        self.assertIn("revoke all on table public.patient_privacy_consents from public, anon, authenticated, service_role", sql)
        self.assertIn("grant select, insert on table public.patient_privacy_consents to service_role", sql)
        self.assertIn("grant usage, select on sequence public.patient_privacy_consents_id_seq to service_role", sql)

    def test_all_clinical_routes_check_active_consent(self):
        root = Path(__file__).resolve().parents[2]
        router_paths = (
            "triage_router.py", "lab_router.py", "skin_router.py", "wound_router.py",
            "soap/history.py", "radar_router.py",
        )
        for router_name in router_paths:
            source = (root / "backend/app/presentation/api/v1/routers" / router_name).read_text()
            self.assertIn("require_patient_consent", source, router_name)


class PatientConsentEndpointTests(unittest.IsolatedAsyncioTestCase):
    async def test_notice_is_substantive_and_status_tracks_versioned_event(self):
        repository = FakeConsentRepository()
        status = await get_consent_status(
            user_id=USER_ID,
            use_case=GetPatientConsentUseCase(repository),
        )
        self.assertFalse(status.accepted)
        self.assertEqual(status.notice_version, PATIENT_PRIVACY_NOTICE_VERSION)
        self.assertGreaterEqual(len(ACTIVE_NOTICE.sections), 4)
        self.assertIn("Google Gemini", " ".join(section.body for section in ACTIVE_NOTICE.sections))

        payload = RecordPatientConsentRequest(
            notice_version=PATIENT_PRIVACY_NOTICE_VERSION,
            privacy_notice_accepted=True,
            health_data_processing_accepted=True,
            ai_processing_acknowledged=True,
        )
        accepted = await record_consent(
            payload=payload,
            user_id=USER_ID,
            use_case=RecordPatientConsentUseCase(repository),
        )
        self.assertTrue(accepted.accepted)
        self.assertEqual(accepted.accepted_at, "2026-11-11T00:00:00+00:00")

    async def test_withdraw_route_records_revocation(self):
        repository = FakeConsentRepository(PatientConsent(PATIENT_PRIVACY_NOTICE_VERSION, "now"))
        response = await withdraw_consent(
            user_id=USER_ID,
            use_case=WithdrawPatientConsentUseCase(repository),
        )
        self.assertIsNone(response)
        self.assertEqual(repository.records[-1][0], "withdrawn")

    async def test_backend_blocks_features_without_active_consent_and_fails_closed(self):
        with self.assertRaises(HTTPException) as denied:
            await require_patient_consent(
                USER_ID, GetPatientConsentUseCase(FakeConsentRepository())
            )
        self.assertEqual(denied.exception.status_code, 403)

        class FailingRepository(FakeConsentRepository):
            async def get_current_consent(self, user_id, notice_version):
                raise ThirdPartyServiceError("offline")

        with self.assertRaises(HTTPException) as unavailable:
            await require_patient_consent(
                USER_ID, GetPatientConsentUseCase(FailingRepository())
            )
        self.assertEqual(unavailable.exception.status_code, 503)


if __name__ == "__main__":
    unittest.main()

import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

from fastapi.responses import JSONResponse

from app.presentation.api.v1.routers.health_router import (
    REQUIRED_SCHEMA_CHECKS,
    check_readiness,
)


COMPLETE_SCHEMA = {name: True for name in REQUIRED_SCHEMA_CHECKS}


class FakeSupabase:
    def __init__(self, result=None, error=None, configured=True):
        self.result = result
        self.error = error
        self.is_configured = configured
        self.called = False

    async def rpc(self, function_name, payload):
        self.called = True
        if function_name != "healty_readiness_check" or payload != {}:
            raise AssertionError("unexpected readiness RPC")
        if self.error:
            raise self.error
        return self.result


OPERATOR_SECRET = "ops-secret-test"


def settings(*, url="https://project.supabase.co", key="sb_secret_test-secret", gemini="configured-gemini", env="production"):
    return SimpleNamespace(
        SUPABASE_URL=url,
        SUPABASE_SERVICE_ROLE_KEY=key,
        GEMINI_API_KEY=gemini,
        PROJECT_NAME="HEALTY",
        ENVIRONMENT=env,
        TELEGRAM_DISPATCH_SECRET=OPERATOR_SECRET,
    )


class ReadinessEndpointTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        checker = patch(
            "app.infrastructure.health.runtime_probes.is_ocr_runtime_ready",
            return_value=True,
        )
        checker.start()
        self.addCleanup(checker.stop)
        gemini = patch(
            "app.infrastructure.health.runtime_probes.is_gemini_runtime_ready",
            return_value=True,
        )
        gemini.start()
        self.addCleanup(gemini.stop)

    def test_new_project_runbook_lists_every_migration_once_in_order(self):
        root = Path(__file__).resolve().parents[2]
        runbook = (root / "docs/NEW_SUPABASE_PROJECT_SETUP.md").read_text()
        listed = [
            line.strip()
            for line in runbook.splitlines()
            if line.strip().startswith("scripts/migration_")
        ]
        expected = sorted(str(path.relative_to(root)) for path in (root / "scripts").glob("migration_*.sql"))

        self.assertEqual(len(listed), len(set(listed)))
        self.assertEqual(set(listed), set(expected))

    def test_probe_migration_checks_required_feature_dependencies_and_is_private(self):
        root = Path(__file__).resolve().parents[2]
        migration = (root / "scripts/migration_backend_readiness_probe.sql").read_text()
        baseline = (root / "scripts/setup_supabase_db.sql").read_text()
        for check in (
            "profiles", "patient_privacy_consents", "privacy_consent_service_permissions",
            "consultations", "consultation_messages", "lab_records",
            "patient_reminders", "patient_adherence_logs",
            "patient_reminders_rls", "patient_adherence_logs_rls",
            "patient_reminders_owner_policy", "patient_adherence_logs_owner_policy",
            "triage_unknown_urgency", "triage_unknown_default",
            "triage_legacy_low_acuity_revoked",
            "skin_records", "wound_records", "soap_records", "medical_knowledge",
            "medicines", "healthcare_facilities", "pgvector", "medical_scans_bucket",
            "medical_rag_rpc", "medicine_search_rpc", "facility_search_rpc",
            "patient_rate_limit_rpc", "patient_rate_limit_pharmacy_bucket",
            "product_data_probe",
        ):
            self.assertIn(f"'{check}'", migration)
        for check in (
            "approved_rag_chunks", "verified_medicine_count",
            "verified_facility_count",
        ):
            self.assertIn(f"'{check}'", migration)
        self.assertIn("revoke all on function public.healty_readiness_check() from public, anon, authenticated", migration)
        self.assertIn("grant execute on function public.healty_readiness_check() to service_role", migration)
        self.assertIn("public.healty_readiness_check()", baseline)
        for check in (
            "product_data_probe", "approved_rag_chunks",
            "verified_medicine_count", "verified_facility_count",
        ):
            self.assertIn(f"'{check}'", baseline)
        for check in (
            "triage_unknown_urgency",
            "triage_unknown_default",
            "triage_legacy_low_acuity_revoked",
            "patient_reminders",
            "patient_adherence_logs",
            "patient_reminders_rls",
            "patient_adherence_logs_rls",
            "patient_reminders_owner_policy",
            "patient_adherence_logs_owner_policy",
        ):
            self.assertIn(f"'{check}'", baseline)

    async def test_missing_core_credentials_is_not_ready_without_exposing_values(self):
        supabase = FakeSupabase(result={"profiles": True})
        response = await check_readiness(
            settings(url="", gemini=""), supabase=supabase
        )

        self.assertIsInstance(response, JSONResponse)
        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"supabase":false', response.body)
        self.assertIn(b'"schema":false', response.body)
        self.assertIn(b'"gemini":false', response.body)
        self.assertNotIn(b"configured-secret", response.body)
        self.assertFalse(supabase.called)

    async def test_anonymous_readiness_hides_schema_and_record_inventory(self):
        response = await check_readiness(settings(), x_cron_secret=None, supabase=FakeSupabase(result=COMPLETE_SCHEMA))

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'"status":"ready"', response.body)
        self.assertIn(b'"checks":', response.body)
        self.assertNotIn(b"data_readiness", response.body)
        self.assertNotIn(b"schema_checks", response.body)
        self.assertNotIn(b"eligible_record_counts", response.body)
        self.assertNotIn(b"check_type", response.body)
        self.assertNotIn(b"configured-secret", response.body)

    async def test_configured_credentials_require_live_complete_schema(self):
        supabase = FakeSupabase(result=COMPLETE_SCHEMA)
        response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=supabase)

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'"status":"ready"', response.body)
        self.assertIn(
            b'"check_type":"supabase_live_gemini_capabilities_ocr_runtime_and_product_data_inventory"',
            response.body,
        )
        self.assertIn(b'"data_readiness":{"status":"unknown"', response.body)
        self.assertTrue(supabase.called)
        self.assertNotIn(b"configured-secret", response.body)

    async def test_product_data_inventory_does_not_confuse_ready_schema_with_full_catalogs(self):
        probe = {
            **COMPLETE_SCHEMA,
            "approved_rag_chunks": 0,
            "verified_medicine_count": 0,
            "verified_facility_count": 12,
        }
        response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=FakeSupabase(result=probe))

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'"status":"ready"', response.body)
        self.assertIn(b'"data_readiness":{"status":"incomplete"', response.body)
        self.assertIn(
            b'"message":"Belum ada data terverifikasi untuk: RAG medis, katalog obat."',
            response.body,
        )
        self.assertIn(b'"approved_rag_chunks":0', response.body)
        self.assertNotIn(b'"approved_rag_chunks":false', response.body)

    async def test_product_data_inventory_only_counts_nonnegative_integers(self):
        probe = {
            **COMPLETE_SCHEMA,
            "approved_rag_chunks": True,
            "verified_medicine_count": -1,
            "verified_facility_count": 1,
        }
        response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=FakeSupabase(result=probe))

        self.assertEqual(response.status_code, 200)
        self.assertIn(b'"data_readiness":{"status":"unknown"', response.body)
        self.assertIn(b'"approved_rag_chunks":null', response.body)

    async def test_missing_migration_or_schema_contract_is_not_ready(self):
        incomplete_schema = {**COMPLETE_SCHEMA, "patient_rate_limit_rpc": False}
        supabase = FakeSupabase(result=incomplete_schema)
        response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=supabase)

        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"schema":false', response.body)
        self.assertIn(b'"patient_rate_limit_rpc":false', response.body)

        missing_reminders = {**COMPLETE_SCHEMA, "patient_reminders_owner_policy": False}
        response = await check_readiness(
            settings(), x_cron_secret=OPERATOR_SECRET, supabase=FakeSupabase(result=missing_reminders)
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"patient_reminders_owner_policy":false', response.body)

        stale_triage = {**COMPLETE_SCHEMA, "triage_legacy_low_acuity_revoked": False}
        response = await check_readiness(
            settings(), x_cron_secret=OPERATOR_SECRET, supabase=FakeSupabase(result=stale_triage)
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"triage_legacy_low_acuity_revoked":false', response.body)

    async def test_supabase_unavailable_or_probe_missing_fails_closed(self):
        for supabase in (
            FakeSupabase(error=RuntimeError("private url and key")),
            FakeSupabase(result=None),
        ):
            with self.subTest(supabase=supabase):
                response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=supabase)
                self.assertEqual(response.status_code, 503)
                self.assertIn(b'"schema":false', response.body)
                self.assertNotIn(b"private url and key", response.body)

    async def test_partial_schema_probe_cannot_report_ready(self):
        for result in ({"profiles": True}, {name: True for name in REQUIRED_SCHEMA_CHECKS if name != "medical_rag_rpc"}):
            with self.subTest(result=result):
                response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=FakeSupabase(result=result))
                self.assertEqual(response.status_code, 503)
                self.assertIn(b'"schema":false', response.body)

    async def test_example_placeholders_do_not_count_as_configured(self):
        supabase = FakeSupabase(result={"profiles": True})
        response = await check_readiness(
            settings(url="https://your-project-id.supabase.co", key="eyJhbGciOi..."),
            supabase=supabase,
        )
        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"supabase":false', response.body)
        self.assertFalse(supabase.called)

    async def test_publishable_key_cannot_masquerade_as_backend_service_credential(self):
        supabase = FakeSupabase(result=COMPLETE_SCHEMA)
        response = await check_readiness(
            settings(key="sb_publishable_public-key"), supabase=supabase
        )

        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"supabase":false', response.body)
        self.assertFalse(supabase.called)

    async def test_missing_ocr_runtime_prevents_readiness(self):
        supabase = FakeSupabase(result=COMPLETE_SCHEMA)
        with patch(
            "app.infrastructure.health.runtime_probes.is_ocr_runtime_ready",
            return_value=False,
        ):
            response = await check_readiness(settings(), x_cron_secret=OPERATOR_SECRET, supabase=supabase)

        self.assertEqual(response.status_code, 503)
        self.assertIn(b'"ocr":false', response.body)

    async def test_local_supabase_is_allowed_only_outside_production(self):
        local = settings(url="http://127.0.0.1:54321", env="development")
        supabase = FakeSupabase(result=COMPLETE_SCHEMA)
        self.assertEqual(
            (await check_readiness(local, supabase=supabase)).status_code, 200
        )

        production = settings(url="http://127.0.0.1:54321")
        supabase = FakeSupabase(result={"profiles": True})
        self.assertEqual(
            (await check_readiness(production, supabase=supabase)).status_code, 503
        )
        self.assertFalse(supabase.called)

    async def test_use_case_injects_custom_probes_cleanly(self):
        from app.application.use_cases.check_system_readiness import CheckSystemReadinessUseCase

        async def ok_gemini(_key: str, _model: str) -> bool:
            return True

        use_case = CheckSystemReadinessUseCase(
            ocr_probe=lambda: True,
            gemini_probe=ok_gemini,
        )
        evaluation = await use_case.execute(
            settings=settings(),
            supabase=FakeSupabase(result={**COMPLETE_SCHEMA, "approved_rag_chunks": 3, "verified_medicine_count": 2, "verified_facility_count": 4}),
        )
        self.assertTrue(evaluation.is_ready)
        self.assertEqual(evaluation.payload["data_readiness"]["status"], "records_present")


if __name__ == "__main__":
    unittest.main()

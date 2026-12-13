import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
import httpx
from fastapi import Depends, FastAPI

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.database.supabase_patient_rate_limit_repository import (
    SupabasePatientRateLimitRepository,
)
from app.presentation.dependencies import get_consume_patient_rate_limit_use_case
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit

PATIENT = "11111111-1111-4111-8111-111111111111"


class PatientRateLimitRepositoryTests(unittest.IsolatedAsyncioTestCase):
    async def test_calls_atomic_rpc_for_a_valid_patient_and_known_bucket(self):
        client = SimpleNamespace(
            is_configured=True,
            rpc=AsyncMock(return_value=17),
        )

        retry_after = await SupabasePatientRateLimitRepository(client).consume(
            PATIENT, "clinical_chat", 12, 120
        )

        self.assertEqual(retry_after, 17)
        client.rpc.assert_awaited_once_with(
            "consume_patient_api_rate_limit",
            {
                "p_user_id": PATIENT,
                "p_bucket": "clinical_chat",
                "p_per_minute": 12,
                "p_per_hour": 120,
            },
        )

    async def test_invalid_identity_policy_or_rpc_result_fails_closed(self):
        client = SimpleNamespace(is_configured=True, rpc=AsyncMock(return_value=True))
        repository = SupabasePatientRateLimitRepository(client)
        for args in (
            ("bad-id", "clinical_chat", 12, 120),
            (PATIENT, "arbitrary_bucket", 12, 120),
            (PATIENT, "clinical_chat", 0, 120),
        ):
            with self.subTest(args=args), self.assertRaises(ValueError):
                await repository.consume(*args)
        with self.assertRaises(ThirdPartyServiceError):
            await repository.consume(PATIENT, "clinical_chat", 12, 120)

    async def test_database_error_is_reported_as_limit_unavailable(self):
        client = SimpleNamespace(
            is_configured=True,
            rpc=AsyncMock(side_effect=RuntimeError("database unavailable")),
        )
        with self.assertRaises(ThirdPartyServiceError):
            await SupabasePatientRateLimitRepository(client).consume(
                PATIENT, "clinical_chat", 12, 120
            )


class PatientRateLimitRouteTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.app = FastAPI()
        guard = patient_rate_limit("clinical_chat", per_minute=12, per_hour=120)

        @self.app.post("/protected", dependencies=[Depends(guard)])
        async def protected():
            return {"ok": True}

        self.use_case = SimpleNamespace(execute=AsyncMock(return_value=0))

        async def user_id():
            return PATIENT

        async def rate_limit_use_case():
            return self.use_case

        self.app.dependency_overrides[get_current_user_id] = user_id
        self.app.dependency_overrides[
            get_consume_patient_rate_limit_use_case
        ] = rate_limit_use_case
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=self.app), base_url="http://test"
        )

    async def asyncTearDown(self):
        await self.client.aclose()

    async def test_requests_under_quota_continue(self):
        response = await self.client.post("/protected")
        self.assertEqual(response.status_code, 200, response.text)
        self.use_case.execute.assert_awaited_once_with(
            PATIENT, "clinical_chat", 12, 120
        )

    async def test_over_quota_returns_429_and_retry_after(self):
        self.use_case.execute.return_value = 42

        response = await self.client.post("/protected")

        self.assertEqual(response.status_code, 429, response.text)
        self.assertEqual(response.headers["retry-after"], "42")

    async def test_database_outage_fails_closed_with_503(self):
        self.use_case.execute.side_effect = ThirdPartyServiceError("offline")

        response = await self.client.post("/protected")

        self.assertEqual(response.status_code, 503, response.text)


class PatientRateLimitMigrationTests(unittest.TestCase):
    def test_quota_migration_is_atomic_shared_and_restricted_to_backend(self):
        sql = (ROOT / "scripts/migration_patient_api_rate_limits.sql").read_text(
            encoding="utf-8"
        ).lower()
        self.assertTrue(sql.strip().startswith("-- shared"))
        self.assertIn("primary key (user_id, bucket, window_seconds, window_start)", sql)
        self.assertIn("on delete cascade", sql)
        self.assertIn("pg_advisory_xact_lock", sql)
        self.assertIn("values (60, p_per_minute), (3600, p_per_hour)", sql)
        self.assertIn("retry_after := greatest", sql)
        self.assertIn("revoke all on function public.consume_patient_api_rate_limit", sql)
        self.assertIn("to service_role", sql)
        self.assertNotIn("grant execute", sql.split("revoke all on function", 1)[0])
        self.assertIn("'pharmacy_search'", sql)

    def test_pharmacy_quota_upgrade_extends_existing_rpc_and_table_constraint(self):
        sql = (ROOT / "scripts/migration_patient_pharmacy_rate_limit.sql").read_text(
            encoding="utf-8"
        ).lower()
        self.assertIn("drop constraint if exists patient_api_rate_limits_bucket_check", sql)
        self.assertIn("'pharmacy_search'", sql)
        self.assertIn("pg_get_functiondef", sql)
        self.assertIn("pg_catalog.replace", sql)

    def test_expensive_patient_routes_have_a_rate_limit_dependency(self):
        expected = {
            "triage_router.py": ("triage_evaluate", "clinical_chat"),
            "lab_router.py": ("lab_scan", "lab_upload"),
            "skin_router.py": ("skin_scan",),
            "wound_router.py": ("wound_scan",),
            "radar_router.py": ("radar_nearby", "radar_geocode"),
            "soap/history.py": ("soap_preview", "soap_export"),
            "pharmacy_router.py": ("pharmacy_search",),
        }
        for filename, buckets in expected.items():
            text = (ROOT / "backend/app/presentation/api/v1/routers" / filename).read_text(
                encoding="utf-8"
            )
            with self.subTest(router=filename):
                for bucket in buckets:
                    self.assertIn(f'patient_rate_limit("{bucket}"', text)


if __name__ == "__main__":
    unittest.main()

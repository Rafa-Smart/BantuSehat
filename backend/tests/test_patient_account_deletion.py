import base64
import json
import re
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.application.use_cases.delete_patient_account import DeletePatientAccountUseCase
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.auth.supabase_token_verifier import (
    RecentAuthenticationRequired,
    SupabaseTokenVerifier,
)
from app.infrastructure.database.supabase_client import SupabaseClient

PATIENT = "11111111-1111-4111-8111-111111111111"


def make_token(claims):
    encode = lambda value: base64.urlsafe_b64encode(
        json.dumps(value, separators=(",", ":")).encode()
    ).decode().rstrip("=")
    return f"{encode({'alg': 'none'})}.{encode(claims)}.signature"


class PatientAccountDeletionTests(unittest.IsolatedAsyncioTestCase):
    async def test_scan_objects_are_removed_in_bounded_batches_before_auth(self):
        paths = [f"scan/{index}" for index in range(205)]
        events = []

        async def list_paths(_user_id):
            events.append("list")
            return paths

        async def delete_paths(batch):
            events.append(("delete", len(batch)))

        async def delete_user(user_id):
            events.append(("auth", user_id))

        repository = SimpleNamespace(
            list_medical_scan_paths=AsyncMock(side_effect=list_paths),
            delete_medical_scan_paths=AsyncMock(side_effect=delete_paths),
            delete_auth_user=AsyncMock(side_effect=delete_user),
        )

        await DeletePatientAccountUseCase(repository).execute(PATIENT)

        self.assertEqual(
            [len(call.args[0]) for call in repository.delete_medical_scan_paths.await_args_list],
            [100, 100, 5],
        )
        repository.delete_auth_user.assert_awaited_once_with(PATIENT)
        self.assertEqual(events, ["list", ("delete", 100), ("delete", 100),
                                  ("delete", 5), ("auth", PATIENT)])

    async def test_storage_listing_failure_never_deletes_auth_user(self):
        repository = SimpleNamespace(
            list_medical_scan_paths=AsyncMock(
                side_effect=ThirdPartyServiceError("storage unavailable")
            ),
            delete_medical_scan_paths=AsyncMock(),
            delete_auth_user=AsyncMock(),
        )

        with self.assertRaises(ThirdPartyServiceError):
            await DeletePatientAccountUseCase(repository).execute(PATIENT)

        repository.delete_medical_scan_paths.assert_not_awaited()
        repository.delete_auth_user.assert_not_awaited()

    async def test_storage_delete_failure_never_deletes_auth_user(self):
        repository = SimpleNamespace(
            list_medical_scan_paths=AsyncMock(return_value=["scan/one"]),
            delete_medical_scan_paths=AsyncMock(
                side_effect=ThirdPartyServiceError("delete failed")
            ),
            delete_auth_user=AsyncMock(),
        )

        with self.assertRaises(ThirdPartyServiceError):
            await DeletePatientAccountUseCase(repository).execute(PATIENT)

        repository.delete_auth_user.assert_not_awaited()

    async def test_invalid_identity_is_rejected_before_repository_access(self):
        repository = SimpleNamespace(
            list_medical_scan_paths=AsyncMock(),
            delete_medical_scan_paths=AsyncMock(),
            delete_auth_user=AsyncMock(),
        )

        with self.assertRaises(ValueError):
            await DeletePatientAccountUseCase(repository).execute("not-a-user-id")

        repository.list_medical_scan_paths.assert_not_awaited()

    async def test_recent_authentication_accepts_fresh_amr_after_auth_verification(self):
        verifier = SupabaseTokenVerifier("https://project.supabase.co", "public")
        verifier.verify = AsyncMock(return_value=PATIENT)
        token = make_token({
            "sub": PATIENT,
            "iat": 1,
            "amr": [{"method": "oauth", "timestamp": 9_900}],
        })

        result = await verifier.verify_recent_authentication(token, now=10_000)

        self.assertEqual(result, PATIENT)
        verifier.verify.assert_awaited_once_with(token)

    async def test_recent_token_refresh_does_not_count_as_recent_reauthentication(self):
        verifier = SupabaseTokenVerifier("https://project.supabase.co", "public")
        verifier.verify = AsyncMock(return_value=PATIENT)
        token = make_token({
            "sub": PATIENT,
            "iat": 9_999,
            "amr": [{"method": "password", "timestamp": 9_000}],
        })

        with self.assertRaises(RecentAuthenticationRequired):
            await verifier.verify_recent_authentication(token, now=10_000)

    async def test_missing_or_malformed_authentication_methods_fail_closed(self):
        verifier = SupabaseTokenVerifier("https://project.supabase.co", "public")
        verifier.verify = AsyncMock(return_value=PATIENT)
        for claims in (
            {"sub": PATIENT},
            {"sub": PATIENT, "amr": [{"method": "token_refresh", "timestamp": 9_999}]},
            {"sub": "22222222-2222-4222-8222-222222222222", "amr": [{"method": "oauth", "timestamp": 9_999}]},
        ):
            with self.subTest(claims=claims), self.assertRaises(RecentAuthenticationRequired):
                await verifier.verify_recent_authentication(make_token(claims), now=10_000)

    async def test_storage_listing_recurses_only_under_the_uuid_owner_prefix(self):
        listings = {
            f"{PATIENT}/": [
                {"name": "derma", "id": None},
                {"name": "wound", "id": None},
                {"name": "legacy.jpg", "id": "object-1"},
            ],
            f"{PATIENT}/derma/": [{"name": "scan.jpg", "id": "object-2"}],
            f"{PATIENT}/wound/": [],
        }

        class FakeResponse:
            def __init__(self, rows):
                self._rows = rows

            def raise_for_status(self):
                return None

            def json(self):
                return self._rows

        class FakeAsyncClient:
            def __init__(self, **_kwargs):
                pass

            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                return None

            async def post(self, _url, *, json, **_kwargs):
                return FakeResponse(listings[json["prefix"]])

        with patch(
            "app.infrastructure.database.supabase_client.get_settings",
            return_value=SimpleNamespace(
                SUPABASE_URL="https://project.supabase.co",
                SUPABASE_SERVICE_ROLE_KEY="sb_secret_test",
            ),
        ), patch(
            "app.infrastructure.database.supabase_client.httpx.AsyncClient",
            FakeAsyncClient,
        ):
            paths = await SupabaseClient().list_owned_storage_objects(
                "medical-scans", PATIENT
            )

        self.assertEqual(set(paths), {
            f"{PATIENT}/legacy.jpg",
            f"{PATIENT}/derma/scan.jpg",
        })

    def test_fresh_schema_cascades_all_patient_rows_from_auth_user_deletion(self):
        schema = (ROOT / "scripts/setup_supabase_db.sql").read_text(encoding="utf-8")
        for table in (
            "profiles",
            "consultations",
            "consultation_messages",
            "lab_records",
            "skin_records",
            "wound_records",
            "soap_records",
        ):
            match = re.search(
                rf"create table if not exists public\.{table}\s*\((.*?);",
                schema,
                re.IGNORECASE | re.DOTALL,
            )
            with self.subTest(table=table):
                self.assertIsNotNone(match, f"missing table {table}")
                self.assertIn("on delete cascade", match.group(1).lower())


if __name__ == "__main__":
    unittest.main()

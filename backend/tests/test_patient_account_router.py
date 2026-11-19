import os
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
import httpx
from app.main import app
from app.presentation.dependencies import get_delete_patient_account_use_case
from app.presentation.patient_security import get_recently_authenticated_user_id

PATIENT = "11111111-1111-4111-8111-111111111111"


class PatientAccountRouterTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.overrides = app.dependency_overrides.copy()
        self.client = httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app), base_url="http://test"
        )

    async def asyncTearDown(self):
        await self.client.aclose()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.overrides)

    async def test_account_deletion_requires_recent_authenticated_session(self):
        response = await self.client.request(
            "DELETE",
            "/api/v1/auth/me", json={"confirmation": "HAPUS AKUN"}
        )
        self.assertEqual(response.status_code, 401, response.text)

    async def test_confirmation_is_required_before_any_deletion_work(self):
        use_case = SimpleNamespace(execute=AsyncMock())
        async def user_id():
            return PATIENT
        async def deletion_use_case():
            return use_case
        app.dependency_overrides[get_recently_authenticated_user_id] = user_id
        app.dependency_overrides[get_delete_patient_account_use_case] = deletion_use_case

        response = await self.client.request(
            "DELETE",
            "/api/v1/auth/me", json={"confirmation": "HAPUS"}
        )

        self.assertEqual(response.status_code, 400, response.text)
        use_case.execute.assert_not_awaited()

    async def test_deletion_identity_comes_from_verified_session(self):
        use_case = SimpleNamespace(execute=AsyncMock())
        async def user_id():
            return PATIENT
        async def deletion_use_case():
            return use_case
        app.dependency_overrides[get_recently_authenticated_user_id] = user_id
        app.dependency_overrides[get_delete_patient_account_use_case] = deletion_use_case

        response = await self.client.request(
            "DELETE",
            "/api/v1/auth/me",
            json={"confirmation": "HAPUS AKUN", "user_id": "22222222-2222-4222-8222-222222222222"},
        )

        self.assertEqual(response.status_code, 204, response.text)
        use_case.execute.assert_awaited_once_with(PATIENT)


if __name__ == "__main__":
    unittest.main()

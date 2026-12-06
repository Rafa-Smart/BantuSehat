"""Integrated unauthorized & cross-tenant access matrix tests."""

import os
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch
from uuid import uuid4

sys.path.insert(0, os.path.dirname(os.path.dirname(__file__)))

import httpx
from app.application.services.community_service import CommunityError
from app.core.auth_errors import AuthUnavailable, InvalidAccessToken
from app.main import app
from app.presentation.dependencies import (
    get_consume_patient_rate_limit_use_case,
    get_patient_consent_use_case,
)
from app.presentation.patient_security import get_patient_access, get_token_verifier
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase

PATIENT_A = "11111111-1111-4111-8111-111111111111"
PATIENT_B = "22222222-2222-4222-8222-222222222222"


class UnauthorizedAccessMatrixTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.old_overrides = app.dependency_overrides.copy()
        self.verifier = SimpleNamespace(verify=AsyncMock(return_value=PATIENT_A))
        self.access_repo = SimpleNamespace(owns_consultation=AsyncMock(return_value=False))

        async def verifier_dep():
            return self.verifier

        async def access_dep():
            return AuthorizePatientAccessUseCase(self.access_repo)

        async def rate_limiter_dep():
            return SimpleNamespace(execute=AsyncMock(return_value=0))

        async def consent_dep():
            return SimpleNamespace(
                execute=AsyncMock(return_value=SimpleNamespace(notice_version="v1", accepted_at="2026-12-01"))
            )

        app.dependency_overrides[get_token_verifier] = verifier_dep
        app.dependency_overrides[get_patient_access] = access_dep
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = rate_limiter_dep
        app.dependency_overrides[get_patient_consent_use_case] = consent_dep
        self.client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")

    async def asyncTearDown(self):
        await self.client.aclose()
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.old_overrides)

    async def test_missing_bearer_token_matrix_returns_401(self):
        endpoints = [
            ("GET", "/api/v1/screening/history"),
            ("GET", "/api/v1/reminders/doses"),
            ("GET", "/api/v1/triage/chat/history/latest"),
            ("POST", "/api/v1/triage/evaluate"),
            ("POST", "/api/v1/soap/preview"),
            ("GET", "/api/v1/community/dm/threads"),
        ]
        for method, path in endpoints:
            with self.subTest(method=method, path=path):
                res = await self.client.request(method, path, json={} if method == "POST" else None)
                self.assertEqual(res.status_code, 401, f"{method} {path} returned {res.status_code}: {res.text}")

    async def test_invalid_or_expired_token_returns_401_and_unavailable_returns_503(self):
        self.verifier.verify = AsyncMock(side_effect=InvalidAccessToken("expired"))
        res_expired = await self.client.get(
            "/api/v1/triage/chat/history/latest",
            headers={"Authorization": "Bearer expired-token"},
        )
        self.assertEqual(res_expired.status_code, 401)

        self.verifier.verify = AsyncMock(side_effect=AuthUnavailable("auth down"))
        res_unavail = await self.client.get(
            "/api/v1/triage/chat/history/latest",
            headers={"Authorization": "Bearer valid-token"},
        )
        self.assertEqual(res_unavail.status_code, 503)

    async def test_cross_patient_consultation_access_denied(self):
        consultation_of_patient_b = str(uuid4())
        res = await self.client.post(
            "/api/v1/triage/chat",
            json={"message": "batuk", "consultation_id": consultation_of_patient_b},
            headers={"Authorization": "Bearer token-patient-a"},
        )
        self.assertEqual(res.status_code, 403)
        self.access_repo.owns_consultation.assert_awaited_once()

    async def test_non_admin_blocked_from_admin_community_endpoint(self):
        from app.presentation.api.v1.routers.community.shared import service as community_service_dep

        fake_svc = SimpleNamespace(
            doctor_applications=AsyncMock(side_effect=CommunityError("Admin role required", 403))
        )
        app.dependency_overrides[community_service_dep] = lambda: fake_svc
        res = await self.client.get(
            "/api/v1/community/admin/applications",
            headers={"Authorization": "Bearer token-patient-a"},
        )
        self.assertEqual(res.status_code, 403)

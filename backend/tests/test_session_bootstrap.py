"""GET /me/bootstrap: peran, persetujuan, dan onboarding dibaca paralel dalam satu request."""
import asyncio
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.application.services.community_service import CommunityError
from app.application.use_cases.get_session_bootstrap import GetSessionBootstrapUseCase
from app.domain.entities.patient_consent import PATIENT_PRIVACY_NOTICE_VERSION
from app.main import app
from app.presentation.dependencies import get_session_bootstrap_use_case
from app.presentation.patient_security import get_current_user_id

USER = "8f14e45f-ceea-467a-9575-1b5a3c4d2e10"


class Members:
    def __init__(self, error=None, delay=0.0):
        self.error, self.delay = error, delay

    async def member(self, user_id, *, create=True):
        await asyncio.sleep(self.delay)
        if self.error:
            raise self.error
        return {"user_id": user_id, "role": "patient", "username": "u", "proof_path": None}

    @staticmethod
    def public_member(row, *, include_private=False):
        return {"user_id": row["user_id"], "role": row["role"], "has_proof": bool(row["proof_path"])}


class Consent:
    def __init__(self, value=None, error=None, delay=0.0):
        self.value, self.error, self.delay = value, error, delay

    async def execute(self, user_id):
        await asyncio.sleep(self.delay)
        if self.error:
            raise self.error
        return self.value


class Profiles:
    def __init__(self, needs=True, error=None, delay=0.0):
        self.needs, self.error, self.delay = needs, error, delay

    async def get(self, user_id):
        await asyncio.sleep(self.delay)
        if self.error:
            raise self.error
        return SimpleNamespace(needs_onboarding=lambda: self.needs)


ACCEPTED = SimpleNamespace(accepted_at="2026-12-01T00:00:00Z")


def test_reads_all_three_in_parallel():
    use_case = GetSessionBootstrapUseCase(Members(delay=0.2), Consent(ACCEPTED, delay=0.2), Profiles(delay=0.2))
    loop = asyncio.new_event_loop()
    started = loop.time()
    result = loop.run_until_complete(use_case.execute(USER))
    elapsed = loop.time() - started
    loop.close()
    assert elapsed < 0.4
    assert result.member["role"] == "patient" and result.consent is ACCEPTED and result.needs_onboarding is True


def test_failed_parts_are_unknown_not_fatal():
    use_case = GetSessionBootstrapUseCase(Members(), Consent(error=RuntimeError()), Profiles(error=ValueError()))
    result = asyncio.run(use_case.execute(USER))
    assert result.consent_known is False and result.consent is None and result.needs_onboarding is None


def test_member_failure_is_raised():
    use_case = GetSessionBootstrapUseCase(Members(error=CommunityError("x", 404)), Consent(), Profiles())
    try:
        asyncio.run(use_case.execute(USER))
    except CommunityError as exc:
        assert exc.status_code == 404
    else:
        raise AssertionError("harus gagal")


def _client(use_case):
    app.dependency_overrides[get_current_user_id] = lambda: USER
    app.dependency_overrides[get_session_bootstrap_use_case] = lambda: use_case
    return TestClient(app)


def teardown_function():
    app.dependency_overrides.clear()


def test_endpoint_shape_for_accepted_patient():
    body = _client(GetSessionBootstrapUseCase(Members(), Consent(ACCEPTED), Profiles(needs=False))).get(
        "/api/v1/me/bootstrap").json()
    assert body == {
        "member": {"user_id": USER, "role": "patient", "has_proof": False},
        "consent": {"accepted": True, "notice_version": PATIENT_PRIVACY_NOTICE_VERSION,
                    "accepted_at": "2026-12-01T00:00:00Z"},
        "needs_onboarding": False,
    }


def test_endpoint_reports_missing_consent_and_unknown_parts():
    body = _client(GetSessionBootstrapUseCase(Members(), Consent(None), Profiles(error=RuntimeError()))).get(
        "/api/v1/me/bootstrap").json()
    assert body["consent"]["accepted"] is False and body["needs_onboarding"] is None
    body = _client(GetSessionBootstrapUseCase(Members(), Consent(error=RuntimeError()), Profiles())).get(
        "/api/v1/me/bootstrap").json()
    assert body["consent"] is None


def test_endpoint_errors():
    response = _client(GetSessionBootstrapUseCase(Members(error=CommunityError("Tidak ada", 404)), Consent(),
                                                  Profiles())).get("/api/v1/me/bootstrap")
    assert response.status_code == 404
    response = _client(GetSessionBootstrapUseCase(Members(error=RuntimeError("bocor?")), Consent(),
                                                  Profiles())).get("/api/v1/me/bootstrap")
    assert response.status_code == 503 and "bocor" not in response.text


def test_endpoint_requires_login():
    app.dependency_overrides.clear()
    assert TestClient(app).get("/api/v1/me/bootstrap").status_code == 401

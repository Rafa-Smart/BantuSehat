"""Endpoint POST /pharmacy/recommendations: flag, validasi, galat, dan bentuk respons tanpa dosis."""

import pytest
from fastapi.testclient import TestClient

from app.application.dtos.recommendation_dtos import (
    RecommendedMedicineDTO,
    RecommendedProductDTO,
    RecommendMedicinesOutput,
)
from app.composition.core import get_consume_patient_rate_limit_use_case
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.main import app
from app.presentation.dependencies import get_recommend_medicines_use_case
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import get_current_user_id

URL = "/api/v1/pharmacy/recommendations"
PATIENT = "11111111-1111-4111-8111-111111111111"


class _AllowAll:
    async def execute(self, *args, **kwargs):
        return 0


class _FakeUseCase:
    def __init__(self, output=None, error=None):
        self._output = output
        self._error = error

    async def execute(self, question):
        if self._error:
            raise self._error
        return self._output


def _ok_output():
    return RecommendMedicinesOutput(
        status="ok",
        recommendations=[
            RecommendedMedicineDTO(
                ingredient="antasida",
                matched_name="Antasida",
                requires_prescription=False,
                rationale="Membantu meredakan keluhan lambung.",
                evidence_quote="antasida dapat meredakan keluhan nyeri ulu hati",
                evidence_source_title="KMK 1186/2022",
                evidence_source_url="https://kemkes.go.id/kmk-1186",
                products=[RecommendedProductDTO("EREG10019512600019.05", "Antasida", "https://cekbpom.pom.go.id/produk/EREG10019512600019/05/detail", "2028-01-01")],
            )
        ],
    )


@pytest.fixture
def client():
    app.dependency_overrides[get_current_user_id] = lambda: PATIENT
    app.dependency_overrides[require_patient_consent] = lambda: None
    app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: _AllowAll()
    try:
        with TestClient(app) as c:
            yield c
    finally:
        app.dependency_overrides.clear()


def _use(output=None, error=None):
    app.dependency_overrides[get_recommend_medicines_use_case] = lambda: _FakeUseCase(output, error)


def test_disabled_by_default_returns_404(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "MEDICINE_RECOMMENDATION_ENABLED", False)
    _use(output=_ok_output())
    response = client.post(URL, json={"question": "nyeri perut setelah makan"})
    assert response.status_code == 404


def test_enabled_returns_grounded_recommendation_without_dosage(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "MEDICINE_RECOMMENDATION_ENABLED", True)
    _use(output=_ok_output())
    response = client.post(URL, json={"question": "nyeri perut setelah makan"})
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    rec = body["recommendations"][0]
    assert "reviewed_label" not in rec
    assert rec["products"][0]["bpom_ref"] == "EREG10019512600019.05"
    assert not any("dos" in key or "aturan" in key for key in rec)


def test_catalog_or_service_failure_maps_to_503(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "MEDICINE_RECOMMENDATION_ENABLED", True)
    _use(error=ThirdPartyServiceError("gemini", "timeout"))
    response = client.post(URL, json={"question": "nyeri perut setelah makan"})
    assert response.status_code == 503


def test_too_short_question_is_rejected(client, monkeypatch):
    monkeypatch.setattr(get_settings(), "MEDICINE_RECOMMENDATION_ENABLED", True)
    _use(output=_ok_output())
    response = client.post(URL, json={"question": "a"})
    assert response.status_code == 422

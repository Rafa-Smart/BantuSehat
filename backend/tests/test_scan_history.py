from types import SimpleNamespace
from unittest.mock import AsyncMock

import pytest

from app.application.use_cases.list_scan_history import (
    ListSkinScanHistoryUseCase,
    ListWoundScanHistoryUseCase,
)
from app.domain.entities.skin_record import LesionRiskLevel, SkinScanRecord
from app.domain.entities.wound_record import WoundScanRecord
from app.infrastructure.database.supabase_medical_scan_storage import SupabaseMedicalScanStorage


OWNER = "11111111-1111-4111-8111-111111111111"
OTHER = "22222222-2222-4222-8222-222222222222"
SCAN = "33333333-3333-4333-8333-333333333333"


@pytest.mark.asyncio
async def test_storage_only_signs_artifacts_owned_by_authenticated_user():
    client = SimpleNamespace(create_signed_download_url=AsyncMock(return_value="https://signed.example/photo"))
    storage = SupabaseMedicalScanStorage(client)
    path = f"{OWNER}/derma/{SCAN}/original.jpg"

    assert await storage.create_download_url(user_id=OWNER, path=path) == "https://signed.example/photo"
    client.create_signed_download_url.assert_awaited_once_with(
        "medical-scans", path, expires_in=300
    )

    with pytest.raises(ValueError, match="bukan milik"):
        await storage.create_download_url(user_id=OTHER, path=path)


@pytest.mark.asyncio
async def test_skin_history_returns_signed_urls_without_leaking_storage_paths():
    raw_path = f"{OWNER}/derma/{SCAN}/original.jpg"
    overlay_path = f"{OWNER}/derma/{SCAN}/focus-overlay.png"
    repo = SimpleNamespace(list_user_skin_records=AsyncMock(return_value=[SkinScanRecord(
        id=SCAN, user_id=OWNER, predicted_class="Dermatitis / inflamasi",
        confidence=0.81, risk_level=LesionRiskLevel.UNKNOWN,
        image_path=raw_path, focus_overlay_path=overlay_path,
        created_at="2026-12-02T08:00:00Z",
    )]))
    storage = SimpleNamespace(create_download_url=AsyncMock(side_effect=["https://signed/photo", "https://signed/overlay"]))

    items = await ListSkinScanHistoryUseCase(repo, storage).execute(OWNER, 10)

    assert items[0].image_url == "https://signed/photo"
    assert items[0].focus_overlay_url == "https://signed/overlay"
    assert raw_path not in repr(items[0])
    repo.list_user_skin_records.assert_awaited_once_with(OWNER, 10)


@pytest.mark.asyncio
async def test_wound_history_is_owner_scoped_and_preserves_triage_summary():
    raw_path = f"{OWNER}/wound/{SCAN}/original.jpg"
    repo = SimpleNamespace(list_user_wound_records=AsyncMock(return_value=[WoundScanRecord(
        id=SCAN, user_id=OWNER, wound_type="Luka lecet",
        healing_phase=None, estimated_healing_min_days=None,
        estimated_healing_max_days=None, infection_signs=False,
        image_path=raw_path, tetanus_risk=False, emergency_level="green",
        clinical_summary="Luka superfisial; foto bukan diagnosis.",
        created_at="2026-12-02T08:00:00Z",
    )]))
    storage = SimpleNamespace(create_download_url=AsyncMock(return_value="https://signed/wound"))

    items = await ListWoundScanHistoryUseCase(repo, storage).execute(OWNER, 5)

    assert items[0].wound_type == "Luka lecet"
    assert items[0].emergency_level == "green"
    assert items[0].image_url == "https://signed/wound"
    assert raw_path not in repr(items[0])
    repo.list_user_wound_records.assert_awaited_once_with(OWNER, 5)

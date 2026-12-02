from dataclasses import dataclass
from typing import Optional

from app.domain.repositories.base_medical_scan_storage import BaseMedicalScanStorage
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.domain.repositories.base_wound_repository import BaseWoundRepository


@dataclass(frozen=True)
class SkinHistoryItem:
    record_id: str
    predicted_class: str
    confidence: float
    risk_level: str
    image_url: Optional[str]
    focus_overlay_url: Optional[str]
    created_at: Optional[str]


@dataclass(frozen=True)
class WoundHistoryItem:
    record_id: str
    wound_type: str
    infection_signs: bool
    tetanus_risk: Optional[bool]
    emergency_level: Optional[str]
    clinical_summary: Optional[str]
    image_url: Optional[str]
    created_at: Optional[str]


class ListSkinScanHistoryUseCase:
    def __init__(self, repository: BaseSkinRepository, storage: BaseMedicalScanStorage):
        self._repository = repository
        self._storage = storage

    async def execute(self, user_id: str, limit: int = 20) -> list[SkinHistoryItem]:
        records = await self._repository.list_user_skin_records(user_id, limit)
        items: list[SkinHistoryItem] = []
        for record in records:
            image_url = await self._sign(user_id, record.image_path)
            overlay_url = await self._sign(user_id, record.focus_overlay_path)
            items.append(SkinHistoryItem(
                record_id=str(record.id), predicted_class=record.predicted_class,
                confidence=record.confidence, risk_level=record.risk_level.value,
                image_url=image_url, focus_overlay_url=overlay_url,
                created_at=record.created_at,
            ))
        return items

    async def _sign(self, user_id: str, path: Optional[str]) -> Optional[str]:
        if not path:
            return None
        return await self._storage.create_download_url(user_id=user_id, path=path)


class ListWoundScanHistoryUseCase:
    def __init__(self, repository: BaseWoundRepository, storage: BaseMedicalScanStorage):
        self._repository = repository
        self._storage = storage

    async def execute(self, user_id: str, limit: int = 20) -> list[WoundHistoryItem]:
        records = await self._repository.list_user_wound_records(user_id, limit)
        items: list[WoundHistoryItem] = []
        for record in records:
            image_url = None
            if record.image_path:
                image_url = await self._storage.create_download_url(
                    user_id=user_id, path=record.image_path
                )
            items.append(WoundHistoryItem(
                record_id=str(record.id), wound_type=record.wound_type,
                infection_signs=record.infection_signs,
                tetanus_risk=record.tetanus_risk,
                emergency_level=record.emergency_level,
                clinical_summary=record.clinical_summary,
                image_url=image_url, created_at=record.created_at,
            ))
        return items

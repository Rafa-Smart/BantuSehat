from dataclasses import dataclass, field
from typing import Dict, List, Optional
from app.domain.entities.screening_record import ScreeningRecord, ScreeningRecordFilter
from app.domain.repositories.base_screening_repository import BaseScreeningRepository


@dataclass
class ScreeningHistorySummary:
    total_records: int = 0
    latest_risk_level: Optional[str] = None
    high_or_emergency_count: int = 0
    by_risk_level: Dict[str, int] = field(default_factory=dict)
    by_category: Dict[str, int] = field(default_factory=dict)


@dataclass
class ScreeningHistoryResult:
    records: List[ScreeningRecord]
    summary: ScreeningHistorySummary


class GetScreeningHistoryUseCase:
    """Use case untuk mengambil riwayat skrining mandiri dan pemantauan risiko kesehatan pasien."""

    def __init__(self, repository: BaseScreeningRepository):
        self._repository = repository

    async def execute(
        self,
        user_id: str,
        module_id: Optional[str] = None,
        category: Optional[str] = None,
        limit: int = 50,
        offset: int = 0,
    ) -> ScreeningHistoryResult:
        if not user_id or not user_id.strip():
            raise ValueError("Identitas pasien (user_id) diperlukan untuk memuat riwayat.")

        filter_params = ScreeningRecordFilter(
            user_id=user_id.strip(),
            module_id=module_id.strip() if module_id else None,
            category=category.strip() if category else None,
            limit=max(1, min(limit, 100)),
            offset=max(0, offset),
        )

        records = await self._repository.get_records(filter_params)

        # Hitung ringkasan statistik pemantauan risiko
        by_risk: Dict[str, int] = {}
        by_cat: Dict[str, int] = {}
        high_emergency_count = 0

        for r in records:
            risk = r.risk_level.lower()
            by_risk[risk] = by_risk.get(risk, 0) + 1
            if risk in {"high", "emergency"}:
                high_emergency_count += 1

            cat = r.category.lower()
            by_cat[cat] = by_cat.get(cat, 0) + 1

        latest_risk = records[0].risk_level if records else None

        summary = ScreeningHistorySummary(
            total_records=len(records),
            latest_risk_level=latest_risk,
            high_or_emergency_count=high_emergency_count,
            by_risk_level=by_risk,
            by_category=by_cat,
        )

        return ScreeningHistoryResult(records=records, summary=summary)

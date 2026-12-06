from typing import Any, Dict, List, Optional
from uuid import uuid4
from app.domain.entities.screening_record import ScreeningRecord
from app.domain.repositories.base_screening_repository import BaseScreeningRepository

CHRONIC_MODULE_IDS = {"hipertensi", "diabetes", "stroke", "ppok"}


class SaveScreeningRecordUseCase:
    """Use case untuk menyimpan rekam hasil skrining mandiri pasien."""

    def __init__(self, repository: BaseScreeningRepository):
        self._repository = repository

    async def execute(
        self,
        user_id: str,
        module_id: str,
        module_title: str,
        risk_level: str,
        score: int,
        answers: Dict[str, Any],
        triggered_rules: Optional[List[Dict[str, Any]]] = None,
        red_flags: Optional[List[str]] = None,
        handoff_triggers: Optional[List[str]] = None,
        title: str = "",
        summary: str = "",
        next_steps: Optional[List[str]] = None,
        disclaimer: str = "",
        category: Optional[str] = None,
        module_version: Optional[str] = None,
        catalog_source: Optional[str] = None,
    ) -> ScreeningRecord:
        if not user_id or not user_id.strip():
            raise ValueError("Identitas pasien (user_id) diperlukan untuk menyimpan riwayat.")
        if not module_id or not module_id.strip():
            raise ValueError("Identitas modul skrining (module_id) tidak valid.")

        # Tentukan kategori jika tidak disediakan
        cat = category
        if not cat:
            cat = "chronic" if module_id.lower() in CHRONIC_MODULE_IDS else "mild"

        record = ScreeningRecord(
            id=str(uuid4()),
            user_id=user_id.strip(),
            module_id=module_id.strip(),
            module_title=module_title.strip() or module_id.replace("_", " ").title(),
            category=cat,
            risk_level=risk_level.lower() if risk_level else "low",
            score=max(0, int(score)),
            module_version=module_version,
            catalog_source=catalog_source,
            answers=answers or {},
            triggered_rules=triggered_rules or [],
            red_flags=red_flags or [],
            handoff_triggers=handoff_triggers or [],
            title=title or f"Hasil Skrining {module_title}",
            summary=summary or "",
            next_steps=next_steps or [],
            disclaimer=disclaimer or "",
        )

        return await self._repository.save_record(record)

"""Persist only an evaluation recomputed from a complete current catalog."""

from typing import Any

from app.application.use_cases.screening.screening_engine import ScreeningEngine
from app.application.use_cases.screening.save_screening_record import SaveScreeningRecordUseCase


class SaveVerifiedScreeningRecordUseCase:
    def __init__(self, engine: ScreeningEngine, save_record: SaveScreeningRecordUseCase):
        self.engine = engine
        self.save_record = save_record

    async def execute(self, user_id: str, module_id: str, answers: dict[str, Any],
                      module_version: str | None = None):
        result = self.engine.evaluate_screening(module_id, answers)
        if module_version and module_version != result["module_version"]:
            raise ValueError("Versi modul telah berubah; jalankan skrining ulang sebelum menyimpan.")
        module = self.engine.get_module(module_id)
        return await self.save_record.execute(
            user_id=user_id, module_id=module_id, module_title=module["title"],
            module_version=result["module_version"], catalog_source=result["catalog_source"],
            risk_level=result["risk_level"], score=result["score"], answers=answers,
            triggered_rules=result["triggered_rules"], red_flags=result["red_flags"],
            handoff_triggers=result["handoff_triggers"], title=result["title"],
            summary=result["summary"], next_steps=result["next_steps"],
            disclaimer=result["disclaimer"],
        )

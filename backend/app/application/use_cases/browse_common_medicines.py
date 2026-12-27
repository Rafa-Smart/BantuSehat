"""Katalog awal tanpa kata kunci: daftar statis nama obat umum dan fungsinya."""

import asyncio
from typing import List

from app.application.ports.medicine_provider import ExternalMedicineProvider
from app.application.use_cases.common_medicine_catalog import build_common_medicine_catalog
from app.domain.entities.medicine import Medicine

COMMON_GENERIC_NAMES: tuple[str, ...] = (
    "paracetamol",
    "ibuprofen",
    "asam mefenamat",
    "amoksisilin",
    "cetirizine",
    "loratadin",
    "antasida",
    "omeprazol",
    "domperidon",
    "oralit",
    "vitamin c",
    "metformin",
)


class BrowseCommonMedicinesUseCase:
    """Katalog awal (tanpa kata kunci) memakai daftar statis; pencarian per nama tetap live."""

    def __init__(
        self,
        provider: ExternalMedicineProvider,
        names: tuple[str, ...] = COMMON_GENERIC_NAMES,
    ) -> None:
        self._provider = provider
        self._names = names

    async def execute(self, limit: int) -> List[Medicine]:
        if self._names is COMMON_GENERIC_NAMES:
            # Katalog bawaan: daftar statis nama obat umum dan fungsinya, tanpa panggilan jaringan.
            catalog = sorted(build_common_medicine_catalog(), key=lambda m: m.generic_name.lower())
            return catalog[:limit]
        batches = await asyncio.gather(
            *(self._provider.search_medicines(name, limit=2) for name in self._names)
        )
        seen: set[str] = set()
        merged: List[Medicine] = []
        for batch in batches:
            for med in batch:
                nie = med.bpom_registration_number
                if not nie or nie in seen:
                    continue
                seen.add(nie)
                merged.append(med)
        merged.sort(key=lambda m: m.generic_name.lower())
        return merged[:limit]

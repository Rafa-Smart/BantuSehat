from typing import Optional
from app.application.dtos.medicine_dtos import (
    MedicineSearchInput,
    MedicineSearchOutput,
    MedicineItemDTO,
)
from app.application.ports.medicine_provider import ExternalMedicineProvider
from app.domain.entities.medicine import Medicine
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.application.use_cases.browse_common_medicines import BrowseCommonMedicinesUseCase


class SearchMedicinesUseCase:
    """
    Use Case Fat: Mengatur pencarian & katalog obat (BPOM + fallback OpenFDA/NIH RxNav),
    memvalidasi batasan regulasi BPOM (mengunci pembelian online untuk obat keras),
    dan menyajikan format terstruktur untuk Presentation.
    """

    def __init__(
        self,
        medicine_repo: BaseMedicineRepository,
        external_client: Optional[ExternalMedicineProvider] = None,
        browse: Optional[BrowseCommonMedicinesUseCase] = None,
    ):
        self._medicine_repo = medicine_repo
        self._external_client = external_client
        self._browse = browse

    async def execute(self, inp: MedicineSearchInput) -> MedicineSearchOutput:
        clean_query = inp.query.strip()
        requested_limit = min(max(inp.limit, 1), 100)

        if not clean_query:
            # Katalog awal diambil langsung dari Cek BPOM (tanpa seed). Tanpa sumber live, hasilnya kosong.
            if self._browse is not None:
                medicines = await self._browse.execute(limit=100)
            else:
                medicines = []
        else:
            retrieval_limit = 100 if inp.filter_class else requested_limit
            medicines = list(
                await self._medicine_repo.search_by_keyword(
                    clean_query,
                    limit=retrieval_limit,
                )
            )
            if self._external_client is not None and len(medicines) < requested_limit:
                ext_results = await self._external_client.search_medicines(
                    clean_query,
                    limit=min(requested_limit, 15),
                )
                medicines = self._merge_unique_medicines(medicines, ext_results)

        items_dto = []
        for med in medicines:
            if inp.filter_class and med.drug_class.value != inp.filter_class:
                continue

            items_dto.append(
                MedicineItemDTO(
                    id=med.id,
                    generic_name=med.generic_name,
                    brand_names=med.brand_names,
                    drug_class=med.drug_class.value,
                    indication=med.indication,
                    standard_dosage="",
                    warnings=med.warnings,
                    can_purchase_online=False,
                    online_search_query=None,
                    is_prescription_required=med.is_prescription_required,
                    bpom_registration_number=med.bpom_registration_number,
                    source_url=med.source_url,
                    verified_at=med.verified_at,
                    registration_expires_at=med.registration_expires_at,
                )
            )
            if len(items_dto) >= requested_limit:
                break

        return MedicineSearchOutput(
            query=clean_query,
            total_found=len(items_dto),
            items=items_dto,
        )

    @staticmethod
    def _merge_unique_medicines(
        primary: list[Medicine],
        secondary: list[Medicine],
    ) -> list[Medicine]:
        merged = list(primary)
        seen = {m.generic_name.strip().lower() for m in primary}
        seen_nie = {m.bpom_registration_number for m in primary if m.bpom_registration_number}
        for item in secondary:
            key = item.generic_name.strip().lower()
            nie = item.bpom_registration_number
            if nie in seen_nie:
                continue
            # Produk BPOM berbeda boleh punya nama generik sama; hanya NIE yang membedakan.
            if nie or key not in seen:
                seen.add(key)
                if nie:
                    seen_nie.add(nie)
                merged.append(item)
        return merged

from app.application.dtos.medicine_dtos import (
    MedicineSearchInput,
    MedicineSearchOutput,
    MedicineItemDTO
)
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository

class SearchMedicinesUseCase:
    """
    Use Case Fat: Mengatur pencarian katalog obat,
    memvalidasi batasan regulasi BPOM (mengunci pembelian online untuk obat keras),
    dan menyajikan format terstruktur untuk Presentation.
    """
    def __init__(self, medicine_repo: BaseMedicineRepository):
        self._medicine_repo = medicine_repo

    async def execute(self, inp: MedicineSearchInput) -> MedicineSearchOutput:
        clean_query = inp.query.strip()
        if not clean_query:
            return MedicineSearchOutput(query="", total_found=0, items=[])

        requested_limit = min(max(inp.limit, 1), 50)
        # Ambil kandidat lebih banyak saat filter golongan aktif. Filtering
        # dilakukan setelah retrieval, jadi hasil kelas yang relevan tidak
        # hilang hanya karena berada di luar 20 kandidat pertama.
        retrieval_limit = 50 if inp.filter_class else requested_limit
        medicines = await self._medicine_repo.search_by_keyword(
            clean_query,
            limit=retrieval_limit,
        )

        items_dto = []
        for med in medicines:
            # Filter kategori jika diminta oleh klien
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
                    # Do not expose purchase destinations until each PSEF
                    # provider/product link has its own verified provenance.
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
            items=items_dto
        )

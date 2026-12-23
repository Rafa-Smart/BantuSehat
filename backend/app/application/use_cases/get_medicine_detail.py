"""Detail satu produk obat dari katalog live (ref = PRODUCT_ID.APPLICATION_ID)."""

from typing import Optional, Protocol

from app.application.dtos.medicine_dtos import MedicineItemDTO
from app.domain.entities.medicine import Medicine


class MedicineDetailProvider(Protocol):
    async def get_medicine(self, ref: str) -> Optional[Medicine]: ...


class GetMedicineDetailUseCase:
    """Hanya data registrasi resmi; ref yang tidak valid atau tidak ditemukan menghasilkan None."""

    def __init__(self, provider: MedicineDetailProvider) -> None:
        self._provider = provider

    async def execute(self, ref: str) -> Optional[MedicineItemDTO]:
        med = await self._provider.get_medicine(ref.strip())
        if med is None:
            return None
        return MedicineItemDTO(
            id=None,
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

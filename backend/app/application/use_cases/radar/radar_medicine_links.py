"""Pure helpers that turn catalog hits into BPOM-guarded medicine links for the radar."""

import re
from typing import List, Optional

from app.application.dtos.radar_dtos import PharmacyProductLinkDTO
from app.domain.entities.medicine import DrugClass, Medicine

UNVERIFIED_NOTICE = (
    "Status obat ini tidak ditemukan atau tidak dapat dipastikan dari katalog. "
    "Jangan membeli berdasarkan saran otomatis; tanyakan kepada apoteker atau dokter."
)
CATALOG_ONLY_NOTICE = (
    "Ini hanya informasi registrasi/katalog. Aplikasi tidak memvalidasi stok, "
    "penjual, atau kecocokan resep; konfirmasikan kepada apoteker/dokter."
)


def normalize_medicine_name(value: str) -> str:
    normalized = value.casefold().strip()
    normalized = re.sub(
        r"\b\d+(?:[.,]\d+)?\s*(?:mg|mcg|µg|ug|g|ml|iu|meq|%)\b", " ", normalized
    )
    return re.sub(r"[^a-z0-9]+", " ", normalized).strip()


def match_catalog_entries(clean_kw: str, candidates: List[Medicine]) -> List[Medicine]:
    """Keep only candidates whose generic or brand name equals the normalized keyword."""
    normalized_query = normalize_medicine_name(clean_kw)
    return [
        medicine for medicine in candidates
        if normalized_query and normalized_query in {
            normalize_medicine_name(medicine.generic_name),
            *(normalize_medicine_name(brand) for brand in medicine.brand_names),
        }
    ]


def select_verified_medicine(matches: List[Medicine]) -> Optional[Medicine]:
    """Ambiguous (differing class/prescription flags) or empty matches never verify."""
    classes = {(m.drug_class, m.is_prescription_required) for m in matches}
    return matches[0] if matches and len(classes) == 1 else None


def _unverified_link(name: str) -> PharmacyProductLinkDTO:
    return PharmacyProductLinkDTO(
        generic_name=name,
        brand_names=[],
        drug_class="Belum terverifikasi",
        can_purchase_online=False,
        is_prescription_required=False,
        regulatory_notice=UNVERIFIED_NOTICE,
        k24klik_url=None,
        goapotik_url=None,
        bpom_registration_number=None,
        source_url=None,
        verified_at=None,
        registration_expires_at=None,
    )


def _verified_link(medicine: Medicine) -> PharmacyProductLinkDTO:
    # Catalog classification alone is not enough to verify a seller or exact SKU,
    # so no purchase URL is ever generated.
    return PharmacyProductLinkDTO(
        generic_name=medicine.generic_name,
        brand_names=medicine.brand_names,
        drug_class=medicine.drug_class.value,
        can_purchase_online=False,
        is_prescription_required=bool(medicine.is_prescription_required) or bool(
            medicine.drug_class == DrugClass.KERAS
        ),
        regulatory_notice=CATALOG_ONLY_NOTICE,
        k24klik_url=None,
        goapotik_url=None,
        bpom_registration_number=medicine.bpom_registration_number,
        source_url=medicine.source_url,
        verified_at=medicine.verified_at,
        registration_expires_at=medicine.registration_expires_at,
    )


def build_medicine_link(clean_kw: str, matches: List[Medicine]) -> PharmacyProductLinkDTO:
    medicine = select_verified_medicine(matches)
    return _unverified_link(clean_kw) if medicine is None else _verified_link(medicine)

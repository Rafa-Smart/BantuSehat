"""Pemilihan produk katalog BPOM untuk satu zat aktif. Dipakai draf pengingat dan rekomendasi obat."""

from typing import List, Optional

from app.application.dtos.medicine_dtos import MedicineItemDTO, MedicineSearchInput
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.core.errors import ThirdPartyServiceError


class CatalogUnavailableError(Exception):
    """Katalog BPOM tidak dapat dihubungi; pemanggil memutuskan cara menandainya."""


async def search_catalog(search: SearchMedicinesUseCase, term: str, limit: int = 10) -> List[MedicineItemDTO]:
    try:
        output = await search.execute(MedicineSearchInput(query=term, limit=limit))
    except ThirdPartyServiceError as exc:
        raise CatalogUnavailableError(str(exc)) from exc
    return list(output.items)


def matching_products(term: str, items: List[MedicineItemDTO], limit: int = 3) -> List[MedicineItemDTO]:
    """Produk yang nama generiknya diawali kata yang dicari, bertautan resmi BPOM.

    Diurut dari nama generik terpendek: produk tunggal lebih dulu daripada kombinasi.
    """
    from app.domain.services.reminder_draft_rules import catalog_ref_from_source_url

    matches = [
        item
        for item in items
        if catalog_ref_from_source_url(item.source_url) and _name_matches(term, item)
    ]
    matches.sort(key=lambda item: len(item.generic_name))
    return matches[:limit]


def pick_single_product(term: str, items: List[MedicineItemDTO]) -> Optional[MedicineItemDTO]:
    found = matching_products(term, items, limit=1)
    return found[0] if found else None


def _name_matches(term: str, item: MedicineItemDTO) -> bool:
    generic = item.generic_name.lower()
    if generic == term or generic.startswith(term + " "):
        return True
    return any(brand.lower() == term for brand in item.brand_names)

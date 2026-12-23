"""Rantai penyedia obat eksternal: sumber utama dulu, cadangan hanya bila utama kosong."""

import logging
from typing import List

from app.application.ports.medicine_provider import ExternalMedicineProvider
from app.domain.entities.medicine import Medicine

logger = logging.getLogger("healty.medicine_provider_chain")


class FallbackMedicineProvider:
    """Cek BPOM (registrasi Indonesia) lebih dulu; OpenFDA/RxNav hanya bila BPOM tidak menemukan apa pun.

    Hasil sumber asing tidak dicampur dengan hasil BPOM supaya pengguna tidak mengira
    produk asing terdaftar di Indonesia.
    """

    def __init__(self, primary: ExternalMedicineProvider, fallback: ExternalMedicineProvider) -> None:
        self._primary = primary
        self._fallback = fallback

    async def search_medicines(self, query: str, limit: int = 10) -> List[Medicine]:
        try:
            found = await self._primary.search_medicines(query, limit=limit)
        except Exception as exc:  # noqa: BLE001 - sumber utama tidak boleh mematikan pencarian
            logger.warning("Primary medicine provider failed (%s)", type(exc).__name__)
            found = []
        if found:
            return found
        return await self._fallback.search_medicines(query, limit=limit)

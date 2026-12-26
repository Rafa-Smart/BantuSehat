"""Katalog awal tanpa kata kunci: obat generik umum yang dicari langsung di Cek BPOM."""

import asyncio
import time
from typing import List, Optional

from app.application.ports.medicine_provider import ExternalMedicineProvider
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


EXTENDED_GENERIC_NAMES: tuple[str, ...] = tuple(dict.fromkeys(COMMON_GENERIC_NAMES + (
    "amlodipin", "captopril", "lisinopril", "candesartan", "valsartan", "bisoprolol", "furosemid",
    "simvastatin", "atorvastatin", "glimepirid", "glibenklamid", "gliklazid", "pioglitazon", "insulin",
    "ranitidin", "lansoprazol", "pantoprazol", "esomeprazol", "simetikon", "sukralfat", "bisakodil", "laktulosa",
    "ambroksol", "bromheksin", "asetilsistein", "salbutamol", "teofilin", "dekstrometorfan", "guaifenesin",
    "pseudoefedrin", "klorfeniramin", "difenhidramin", "fexofenadin", "desloratadin", "ketotifen",
    "natrium diklofenak", "ketoprofen", "meloksikam", "piroksikam", "naproksen", "deksametason",
    "prednison", "metilprednisolon", "hidrokortison", "betametason", "kloramfenikol",
    "azitromisin", "klaritromisin", "eritromisin", "sefadroksil", "sefiksim", "seftriakson", "siprofloksasin",
    "levofloksasin", "doksisiklin", "tetrasiklin", "metronidazol", "kotrimoksazol", "klindamisin",
    "flukonazol", "ketokonazol", "mikonazol", "nistatin", "asiklovir", "albendazol", "mebendazol",
    "pirantel", "ivermektin", "hidroksiklorokuin", "klorokuin", "primakuin", "artesunat",
    "vitamin b kompleks", "vitamin d", "vitamin e", "asam folat", "kalsium", "zat besi", "zinc", "multivitamin",
    "betahistin", "flunarizin", "sinarizin", "diazepam", "alprazolam", "amitriptilin", "fenitoin", "karbamazepin",
    "asam valproat", "levotiroksin", "propiltiourasil", "alopurinol", "kolkisin", "sildenafil",
    "tramadol", "kodein", "morfin", "lidokain", "povidon iodin", "gentamisin", "kloramfenikol tetes mata",
    "tetrahidrozolin", "oksimetazolin", "xylometazolin", "hiosin", "loperamid", "atapulgit", "karbon aktif",
)))


class CatalogPool:
    """Katalog yang terus bertambah: hasil Cek BPOM dikumpulkan di latar belakang dan dipakai bersama semua permintaan."""

    def __init__(self, ttl_seconds: float = 6 * 3600, clock=time.monotonic) -> None:
        self.items: dict[str, Medicine] = {}
        self.task: Optional[asyncio.Task] = None
        self.finished_at: Optional[float] = None
        self._ttl = ttl_seconds
        self._clock = clock

    def needs_harvest(self) -> bool:
        if self.task is not None and not self.task.done():
            return False
        return self.finished_at is None or self._clock() - self.finished_at > self._ttl

    def mark_finished(self) -> None:
        self.finished_at = self._clock() if self.items else None


_POOL = CatalogPool()


class BrowseCommonMedicinesUseCase:
    """Hanya hasil yang punya NIE BPOM; sumber lain (cadangan OpenFDA) tidak masuk katalog ini."""

    HARVEST_PARALLEL = 3
    POOLED_PER_NAME = 15
    WAIT_SECONDS = 9.0

    def __init__(
        self,
        provider: ExternalMedicineProvider,
        names: tuple[str, ...] = COMMON_GENERIC_NAMES,
    ) -> None:
        self._provider = provider
        self._names = names

    async def _harvest(self, pool: CatalogPool) -> None:
        gate = asyncio.Semaphore(self.HARVEST_PARALLEL)

        async def one(name: str) -> None:
            async with gate:
                try:
                    found = await self._provider.search_medicines(name, limit=self.POOLED_PER_NAME)
                except Exception:  # satu nama gagal tidak boleh menghentikan pengumpulan
                    return
            for med in found:
                if med.bpom_registration_number:
                    pool.items.setdefault(med.bpom_registration_number, med)

        try:
            await asyncio.gather(*(one(n) for n in EXTENDED_GENERIC_NAMES))
        finally:
            pool.mark_finished()

    async def _pooled(self, limit: int) -> List[Medicine]:
        pool = _POOL
        if pool.needs_harvest():
            pool.task = asyncio.ensure_future(self._harvest(pool))
        if pool.task is not None and not pool.task.done():
            await asyncio.wait({pool.task}, timeout=self.WAIT_SECONDS)
        merged = sorted(pool.items.values(), key=lambda m: m.generic_name.lower())
        return merged[:limit]

    async def execute(self, limit: int) -> List[Medicine]:
        if self._names is COMMON_GENERIC_NAMES:
            # Katalog bawaan: kumpulkan banyak obat dari Cek BPOM di latar belakang, makin lama makin lengkap.
            return await self._pooled(limit)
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

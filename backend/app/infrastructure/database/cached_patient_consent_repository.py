"""Cache singkat di dalam proses untuk persetujuan privasi yang AKTIF.

Hampir setiap endpoint pasien menjalankan `require_patient_consent`, yang sebelumnya membaca Supabase
di setiap request (satu perjalanan AS↔Mumbai). Dekorator ini menyimpan hanya hasil "sudah setuju"
selama `ttl_seconds`; hasil "belum setuju" tidak pernah disimpan, jadi pengguna yang baru setuju
langsung lolos. Pencatatan setuju/penarikan lewat repository ini langsung membatalkan cache, sehingga
penarikan berlaku seketika di proses ini; proses lain (bila kelak ada) paling lama `ttl_seconds`.
"""
from __future__ import annotations

import time
from collections.abc import Callable
from typing import Optional

from app.domain.entities.patient_consent import PatientConsent
from app.domain.repositories.base_patient_consent_repository import BasePatientConsentRepository

DEFAULT_TTL_SECONDS = 60.0
MAX_ENTRIES = 10_000


class ConsentCache:
    """Penyimpanan bersama (satu per proses) agar berlaku antar-request."""

    def __init__(self, ttl_seconds: float = DEFAULT_TTL_SECONDS, *, clock: Callable[[], float] = time.monotonic,
                 max_entries: int = MAX_ENTRIES):
        self._ttl = ttl_seconds
        self._clock = clock
        self._max = max_entries
        self._entries: dict[tuple[str, str], tuple[float, PatientConsent]] = {}
        self._generations: dict[str, int] = {}

    def generation(self, user_id: str) -> int:
        return self._generations.get(user_id, 0)

    def get(self, user_id: str, notice_version: str) -> Optional[PatientConsent]:
        key = (user_id, notice_version)
        entry = self._entries.get(key)
        if entry is None:
            return None
        expires_at, consent = entry
        if self._clock() >= expires_at:
            self._entries.pop(key, None)
            return None
        return consent

    def put(self, user_id: str, notice_version: str, consent: PatientConsent, *, generation: int) -> None:
        """Simpan hanya bila tidak ada pencatatan setuju/penarikan sejak bacaan dimulai."""
        if self.generation(user_id) != generation:
            return
        if len(self._entries) >= self._max:
            self._entries.clear()  # batas memori sederhana; akibatnya hanya satu bacaan ulang per pengguna
        self._entries[(user_id, notice_version)] = (self._clock() + self._ttl, consent)

    def forget_user(self, user_id: str) -> None:
        self._generations[user_id] = self.generation(user_id) + 1
        for key in [key for key in self._entries if key[0] == user_id]:
            self._entries.pop(key, None)


class CachedPatientConsentRepository(BasePatientConsentRepository):
    def __init__(self, inner: BasePatientConsentRepository, cache: ConsentCache):
        self._inner = inner
        self._cache = cache

    async def get_current_consent(self, user_id: str, notice_version: str) -> Optional[PatientConsent]:
        cached = self._cache.get(user_id, notice_version)
        if cached is not None:
            return cached
        generation = self._cache.generation(user_id)
        consent = await self._inner.get_current_consent(user_id, notice_version)
        if consent is not None:
            self._cache.put(user_id, notice_version, consent, generation=generation)
        return consent

    async def record_consent(self, user_id: str, notice_version: str) -> PatientConsent:
        self._cache.forget_user(user_id)
        return await self._inner.record_consent(user_id, notice_version)

    async def record_withdrawal(self, user_id: str, notice_version: str) -> None:
        # Batalkan sebelum DAN sesudah; penghitung generasi menolak bacaan lama yang selesai belakangan.
        self._cache.forget_user(user_id)
        try:
            await self._inner.record_withdrawal(user_id, notice_version)
        finally:
            self._cache.forget_user(user_id)

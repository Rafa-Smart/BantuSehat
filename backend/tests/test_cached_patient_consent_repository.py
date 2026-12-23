"""Cache persetujuan: hanya 'sudah setuju' yang disimpan, penarikan berlaku seketika, bacaan basi ditolak."""
import asyncio

from app.domain.entities.patient_consent import PatientConsent
from app.domain.repositories.base_patient_consent_repository import BasePatientConsentRepository
from app.infrastructure.database.cached_patient_consent_repository import (
    CachedPatientConsentRepository,
    ConsentCache,
)

USER, OTHER, VERSION = "u-1", "u-2", "v2"
def _consent():
    return PatientConsent(notice_version=VERSION, accepted_at="2026-12-01T00:00:00Z")


class FakeRepo(BasePatientConsentRepository):
    def __init__(self, consent=None, gate: asyncio.Event | None = None):
        self.consent, self.gate, self.reads, self.withdrawals = consent, gate, 0, 0

    async def get_current_consent(self, user_id, notice_version):
        self.reads += 1
        if self.gate:
            await self.gate.wait()
        return self.consent

    async def record_consent(self, user_id, notice_version):
        self.consent = _consent()
        return self.consent

    async def record_withdrawal(self, user_id, notice_version):
        self.withdrawals += 1
        self.consent = None


class Clock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


def test_accepted_consent_is_read_once_within_ttl_then_refreshed():
    clock, inner = Clock(), FakeRepo(_consent())
    repo = CachedPatientConsentRepository(inner, ConsentCache(60, clock=clock))

    async def go():
        for _ in range(5):
            assert await repo.get_current_consent(USER, VERSION) is not None
        clock.now = 61
        await repo.get_current_consent(USER, VERSION)
    asyncio.run(go())
    assert inner.reads == 2


def test_missing_consent_is_never_cached_so_new_acceptance_passes_immediately():
    inner = FakeRepo(None)
    repo = CachedPatientConsentRepository(inner, ConsentCache())

    async def go():
        assert await repo.get_current_consent(USER, VERSION) is None
        assert await repo.get_current_consent(USER, VERSION) is None
        await repo.record_consent(USER, VERSION)
        return await repo.get_current_consent(USER, VERSION)
    assert asyncio.run(go()) is not None
    assert inner.reads == 3


def test_withdrawal_takes_effect_immediately_and_only_for_that_user():
    cache = ConsentCache()
    inner = FakeRepo(_consent())
    repo = CachedPatientConsentRepository(inner, cache)

    async def go():
        await repo.get_current_consent(USER, VERSION)
        await repo.get_current_consent(OTHER, VERSION)
        await repo.record_withdrawal(USER, VERSION)
        return await repo.get_current_consent(USER, VERSION), cache.get(OTHER, VERSION)
    mine, other = asyncio.run(go())
    assert mine is None and other is not None


def test_read_that_started_before_withdrawal_cannot_repopulate_cache():
    gate = asyncio.Event()
    inner = FakeRepo(_consent(), gate=gate)
    cache = ConsentCache()
    repo = CachedPatientConsentRepository(inner, cache)

    async def go():
        slow_read = asyncio.create_task(repo.get_current_consent(USER, VERSION))
        await asyncio.sleep(0)            # bacaan lama sedang menunggu Supabase
        inner.gate = None
        await repo.record_withdrawal(USER, VERSION)
        gate.set()
        await slow_read                   # selesai belakangan dengan hasil "setuju" yang basi
        return cache.get(USER, VERSION)
    assert asyncio.run(go()) is None


def test_composition_shares_one_cache_across_requests():
    from app.composition.core import get_patient_consent_repository

    first, second = get_patient_consent_repository(), get_patient_consent_repository()
    assert isinstance(first, CachedPatientConsentRepository)
    assert first._cache is second._cache

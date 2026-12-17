import asyncio
import unittest

from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.domain.repositories.base_soap_repository import BaseSoapRepository


class _SlowRepo(BaseSoapRepository):
    """Setiap query butuh 50 ms; mencatat berapa query berjalan bersamaan."""

    def __init__(self):
        self.inflight = 0
        self.peak = 0
        self.saved = None

    async def _query(self, value):
        self.inflight += 1
        self.peak = max(self.peak, self.inflight)
        await asyncio.sleep(0.05)
        self.inflight -= 1
        return value

    async def get_patient_profile(self, user_id):
        return await self._query({"id": user_id, "full_name": "Pasien Uji", "birth_date": "1994-05-15", "gender": "male"})

    async def get_consultation_data(self, user_id, consultation_id):
        return await self._query(None)

    async def get_patient_lab_records(self, user_id, consultation_id=None, record_ids=None):
        return await self._query([])

    async def get_patient_skin_records(self, user_id, consultation_id=None, record_ids=None):
        return await self._query([])

    async def get_patient_wound_records(self, user_id, consultation_id=None, record_ids=None):
        return await self._query([])

    async def get_latest_screening_record(self, user_id):
        return await self._query(None)

    async def get_patient_measurements(self, user_id, limit=20):
        return await self._query([])

    async def get_patient_reminders(self, user_id, limit=10):
        return await self._query([])

    async def save_soap_record(self, record):
        self.saved = record
        return record.id


class SoapPreviewConcurrencyTests(unittest.IsolatedAsyncioTestCase):
    async def test_independent_queries_run_concurrently(self):
        repo = _SlowRepo()
        loop = asyncio.get_running_loop()
        start = loop.time()
        await GenerateSoapPreviewUseCase(repo).execute(GenerateSoapInput(user_id="u1", manual_note="batuk 2 hari"))
        elapsed = loop.time() - start
        self.assertGreaterEqual(repo.peak, 4)
        # Berurutan: 7 query x 50 ms = 350 ms. Paralel: profil + satu gelombang.
        self.assertLess(elapsed, 0.25)

    async def test_missing_clinical_data_still_rejected(self):
        with self.assertRaises(ValueError):
            await GenerateSoapPreviewUseCase(_SlowRepo()).execute(
                GenerateSoapInput(user_id="u1", require_clinical_data=True)
            )

    async def test_failure_in_one_query_propagates(self):
        repo = _SlowRepo()

        async def boom(*_a, **_k):
            raise ValueError("rekam rusak")

        repo.get_patient_reminders = boom
        with self.assertRaises(ValueError):
            await GenerateSoapPreviewUseCase(repo).execute(GenerateSoapInput(user_id="u1", manual_note="x"))

import os
import sys

# Ensure backend root is on sys.path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.entities.medicine import Medicine, DrugClass
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase

# Mock InMemory Repository for Triage (Zero External Network Dependency)
class MockTriageRepository(BaseTriageRepository):
    def __init__(self):
        self.saved_sessions = []

    async def save_triage_session(self, user_id: str, finding: TriageFinding, consultation_id=None) -> str:
        if consultation_id:
            self.saved_sessions.append((user_id, finding, consultation_id))
            return consultation_id
        self.saved_sessions.append((user_id, finding))
        return f"mock-session-{len(self.saved_sessions)}"

    async def get_latest_session(self, user_id: str):
        for entry in reversed(self.saved_sessions):
            uid, finding = entry[:2]
            if uid == user_id:
                return finding
        return None

# Mock InMemory Repository for Medicine
class MockMedicineRepository(BaseMedicineRepository):
    def __init__(self, medicines):
        self._medicines = medicines

    async def search_by_keyword(self, query: str, limit: int = 10):
        q = query.lower()
        return [
            m for m in self._medicines 
            if q in m.generic_name.lower() or any(q in b.lower() for b in m.brand_names)
        ][:limit]

    async def get_by_id(self, medicine_id: int):
        for m in self._medicines:
            if m.id == medicine_id:
                return m
        return None

    async def get_by_category(self, drug_class: str, limit: int = 20):
        return [m for m in self._medicines if m.drug_class.value == drug_class][:limit]


import unittest

class TriageAndMedicineUseCaseTests(unittest.IsolatedAsyncioTestCase):
    async def test_missing_symptom_parameters_remain_unassessed(self):
        repo = MockTriageRepository()
        result = await EvaluateTriageUseCase(repo).execute(TriageEvaluationInput(
            user_id="patient", chief_complaint="Saya merasa tidak enak badan"
        ))

        self.assertEqual(result.urgency, TriageUrgency.UNKNOWN)
        self.assertFalse(result.is_emergency)
        self.assertIn("skala nyeri", result.recommended_action)
        self.assertIn("berapa hari", result.recommended_action)

    async def test_triage_red_flag_emergency_detection(self):
        """Memastikan Red Flag Kemenkes terdeteksi deterministik sebelum memanggil AI."""
        repo = MockTriageRepository()
        use_case = EvaluateTriageUseCase(repo)

        inp = TriageEvaluationInput(
            user_id="user-123",
            chief_complaint="Dada terasa seperti tertindih dan nyeri dada tembus ke punggung",
            duration_days=1,
            pain_scale=9
        )

        result = await use_case.execute(inp)

        self.assertEqual(result.urgency, TriageUrgency.RED)
        self.assertTrue(result.is_emergency)
        self.assertIn("119", result.emergency_instruction)
        self.assertGreater(len(result.cited_guidelines), 0)
        self.assertEqual(len(repo.saved_sessions), 1)

    async def test_triage_red_flags_cover_variants_and_respect_explicit_negation(self):
        repo = MockTriageRepository()
        use_case = EvaluateTriageUseCase(repo)
        urgent = [
            "Saya sulit bernafas",
            "Tidak bisa bernapas",
            "Saya megap-megap dan dada terasa sakit berat",
            "Sakit dada sejak tadi disertai keringat dingin",
            "Dada kiri nyeri menjalar ke lengan",
            "Wajah mencong dan bicara pelo",
            "Mulut mencong mendadak",
            "Darah belum berhenti keluar",
            "Pendarahan banyak setelah jatuh",
            "Perdarahan tidak berhenti",
            "Luka berdarah terus",
            "Tidak sesak, tapi nyeri dada berat",
            "Tidak ada sesak napas, namun tiba-tiba bicara pelo",
            "Lidah saya membengkak setelah minum obat",
            "Tenggorokan terasa tertutup dan sulit menelan",
            "Dokter pernah menyebut ini syok anafilaktik",
            "Tangan kanan tiba-tiba mati rasa",
            "Kaki kiri saya mendadak lemah",
            "Sakit kepala hebat muncul tiba-tiba dan belum pernah seperti ini",
            "Tiba-tiba nyeri kepala sangat berat",
            "Penglihatan tiba-tiba hilang sebelah",
            "Mendadak pandangan saya kabur",
            "Saya kehilangan keseimbangan secara tiba-tiba",
            "Mendadak sulit berjalan",
        ]
        for complaint in urgent:
            with self.subTest(complaint=complaint):
                result = await use_case.execute(TriageEvaluationInput(
                    user_id="patient", chief_complaint=complaint, duration_days=1, pain_scale=1
                ))
                self.assertTrue(result.is_emergency)

        denied = [
            "Saya tidak pingsan",
            "Saya tidak ngos-ngosan",
            "Dada tidak terasa sakit",
            "Luka tidak berdarah banyak",
            "Tidak sesak napas dan tidak ada nyeri dada kiri",
            "Saya tidak pernah kejang",
            "Lidah saya tidak membengkak",
            "Tenggorokan tidak terasa tertutup",
            "Batuk darah disangkal",
            "Pasien menyangkal nyeri dada",
            "Tidak mengalami sesak napas",
            "Saya tidak mengalami anafilaksis",
            "Tangan saya lemah setelah olahraga dari tadi pagi",
            "Pandangan saya agak kabur sejak memakai kacamata baru",
            "Saya tidak sakit kepala hebat mendadak",
            "Sakit kepala ringan sejak beberapa minggu",
            "Keseimbangan saya buruk sejak beberapa tahun",
        ]
        for complaint in denied:
            with self.subTest(complaint=complaint):
                result = await use_case.execute(TriageEvaluationInput(
                    user_id="patient", chief_complaint=complaint, duration_days=1, pain_scale=1
                ))
                self.assertFalse(result.is_emergency)

    async def test_non_emergency_complaint_remains_unassessed_without_clinical_triage_data(self):
        """Nyeri/durasi dan teks tanpa red flag tidak membuktikan kategori GREEN."""
        repo = MockTriageRepository()
        use_case = EvaluateTriageUseCase(repo)

        inp = TriageEvaluationInput(
            user_id="user-456",
            chief_complaint="Sedikit bersin dan tenggorokan agak gatal baru tadi pagi",
            duration_days=1,
            pain_scale=2
        )

        result = await use_case.execute(inp)

        self.assertEqual(result.urgency, TriageUrgency.UNKNOWN)
        self.assertFalse(result.is_emergency)
        self.assertIsNone(result.emergency_instruction)
        self.assertIn("bukan bukti", result.recommended_action.lower())
        self.assertEqual(result.cited_guidelines, [])

    async def test_ordinary_allergy_without_airway_or_systemic_red_flags_is_not_red(self):
        result = await EvaluateTriageUseCase(MockTriageRepository()).execute(
            TriageEvaluationInput(
                user_id="patient",
                chief_complaint="Saya bersin setelah terkena debu dan punya alergi ringan",
            )
        )

        self.assertEqual(result.urgency, TriageUrgency.UNKNOWN)
        self.assertFalse(result.is_emergency)

    async def test_high_pain_and_long_duration_do_not_trigger_unsupported_yellow_rule(self):
        result = await EvaluateTriageUseCase(MockTriageRepository()).execute(
            TriageEvaluationInput(
                user_id="patient", chief_complaint="nyeri lutut",
                duration_days=10, pain_scale=9,
            )
        )
        self.assertEqual(result.urgency, TriageUrgency.UNKNOWN)
        self.assertIn("belum dinilai", result.recommended_action.lower())

    async def test_medicine_search_enforces_bpom_online_purchase_lock(self):
        """Memastikan obat keras (antibiotik) dikunci secara ketat dari pembelian online."""
        sample_meds = [
            Medicine(
                id=1,
                generic_name="Parasetamol 500 mg",
                brand_names=["Panadol"],
                drug_class=DrugClass.BEBAS,
                indication="Demam & pusing",
                standard_dosage="3x sehari",
                contraindications=None,
                warnings=None,
                online_search_query="paracetamol",
                is_prescription_required=False
            ),
            Medicine(
                id=2,
                generic_name="Amoksisilin 500 mg",
                brand_names=["Amoxsan"],
                drug_class=DrugClass.KERAS,
                indication="Infeksi bakteri",
                standard_dosage="3x sehari habiskan",
                contraindications="Alergi penisilin",
                warnings="Wajib resep dokter",
                online_search_query="amoxicillin",
                is_prescription_required=True
            )
        ]

        repo = MockMedicineRepository(sample_meds)
        use_case = SearchMedicinesUseCase(repo)

        # Cari Parasetamol (Bebas)
        res_bebas = await use_case.execute(MedicineSearchInput(query="Parasetamol"))
        self.assertEqual(res_bebas.total_found, 1)
        self.assertFalse(res_bebas.items[0].can_purchase_online)
        self.assertEqual(res_bebas.items[0].standard_dosage, "")
        self.assertIsNone(res_bebas.items[0].online_search_query)

        # Cari Amoksisilin (Keras)
        res_keras = await use_case.execute(MedicineSearchInput(query="Amoksisilin"))
        self.assertEqual(res_keras.total_found, 1)
        self.assertFalse(res_keras.items[0].can_purchase_online)
        self.assertIsNone(res_keras.items[0].online_search_query)
        self.assertTrue(res_keras.items[0].is_prescription_required)

import asyncio
import os
import sys
import unittest

# Ensure backend root is on sys.path
backend_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from app.domain.services.soap_wording import ICD10_NOT_ASSIGNED
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.domain.entities.medicine import Medicine, DrugClass
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk, ClinicalChatMessage
from app.domain.entities.lab_record import LabTestItem, LabValueStatus, LabAnalysisResult
from app.domain.repositories.base_triage_repository import BaseTriageRepository
from app.domain.repositories.base_medicine_repository import BaseMedicineRepository
from app.domain.repositories.base_knowledge_repository import BaseKnowledgeRepository
from app.domain.repositories.base_lab_repository import BaseLabRepository
from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.dtos.medicine_dtos import MedicineSearchInput
from app.application.dtos.chat_dtos import ClinicalChatInput
from app.application.dtos.lab_dtos import LabScanInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase
from app.infrastructure.standards.loinc_kemenkes_dictionary import (
    find_loinc_entry,
    evaluate_lab_value,
    LOINC_KEMENKES_MASTER
)
from app.infrastructure.ocr.document_extractor import DocumentExtractor

from app.domain.entities.skin_record import SkinScanRecord, LesionRiskLevel, ABCDEAssessment
from app.domain.repositories.base_skin_repository import BaseSkinRepository
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.application.dtos.skin_dtos import SkinScanInput
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.domain.services.dermascan_taxonomy import HAM10000_TAXONOMY, evaluate_abcde_risk
from app.infrastructure.vision.heatmap_generator import HeatmapGenerator
from app.infrastructure.vision.gemini_skin_classifier import GeminiSkinClassifierGateway

class MockSkinRepository(BaseSkinRepository):
    def __init__(self):
        self.saved_records = []

    async def save_skin_record(self, record: SkinScanRecord) -> str:
        self.saved_records.append(record)
        return f"mock-skin-{len(self.saved_records)}"

    async def get_skin_record_by_id(self, record_id: str):
        return None

    async def list_user_skin_records(self, user_id: str, limit: int = 20):
        return self.saved_records


class MockMedicalScanStorage:
    def __init__(self):
        self.stored = []
        self.deleted = []

    async def store_scan(self, *, user_id, scan_id, scan_kind, original_image, focus_overlay=None):
        prefix = f"{user_id}/{scan_kind}/{scan_id}"
        paths = (f"{prefix}/original.jpg", f"{prefix}/focus-overlay.png" if focus_overlay else None)
        self.stored.append((scan_kind, original_image, focus_overlay, paths))
        return paths

    async def delete_objects(self, paths):
        self.deleted.append(paths)


class StubMelanomaClassifier(BaseSkinClassifierGateway):
    """Explicit inference double for use-case tests; never wired into the app."""
    def __init__(self):
        self.last_patient_context = None

    async def classify_and_locate(self, image_bytes, patient_context=None):
        self.last_patient_context = patient_context
        return "Melanoma", 0.92, LesionRiskLevel.HIGH, (45, 45, 175, 175), {
            "predicted_class_code": "mel",
            "asymmetry_detected": True,
            "border_irregular": True,
            "detected_colors": ["black", "dark brown", "reddish"],
            "clinical_notes": "test fixture reviewed",
        }

from app.domain.entities.wound_record import WoundScanRecord, FirstAidStep
from app.domain.repositories.base_wound_repository import BaseWoundRepository
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.application.dtos.wound_dtos import WoundScanInput
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase
from app.domain.services.wound_taxonomy import WOUND_TAXONOMY, ANTI_MYTH_WARNINGS, generate_first_aid_steps
from app.infrastructure.vision.gemini_wound_classifier import GeminiWoundClassifierGateway

class MockWoundRepository(BaseWoundRepository):
    def __init__(self):
        self.saved_records = []

    async def save_wound_record(self, record: WoundScanRecord) -> str:
        self.saved_records.append(record)
        return f"mock-wound-{len(self.saved_records)}"

    async def get_wound_record_by_id(self, record_id: str):
        return None

    async def list_user_wound_records(self, user_id: str, limit: int = 20):
        return self.saved_records


class StubWoundClassifier(BaseWoundClassifierGateway):
    """Explicit fixture-based inference double; never wired into the app."""
    def __init__(self, wound_key="burn_degree_2", infection=False, tetanus=False):
        self.wound_key = wound_key
        self.infection = infection
        self.tetanus = tetanus
        self.last_patient_context = None

    async def classify_wound(self, image_bytes, patient_context=None):
        self.last_patient_context = patient_context
        tax = WOUND_TAXONOMY[self.wound_key]
        return tax["name"], None, None, None, self.infection, self.tetanus, {
            "wound_type_key": self.wound_key,
            "infection_signs": self.infection,
            "tetanus_risk": self.tetanus,
            "clinical_description": "test fixture reviewed",
        }

from app.domain.entities.facility import HealthcareFacility, FacilityType
from app.domain.repositories.base_facility_repository import BaseFacilityRepository, BaseOverpassGateway, BaseGeocodingGateway
from app.application.dtos.radar_dtos import RadarQueryInput, GeocodeInput
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.use_cases.geocode_address import GeocodeAddressUseCase
from app.infrastructure.spatial.haversine_calculator import HaversineCalculator
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway
from app.infrastructure.spatial.nominatim_geocoding_gateway import NominatimGeocodingGateway
from app.infrastructure.database.supabase_facility_repository import SupabaseFacilityRepository

class MockOverpassGateway(BaseOverpassGateway):
    def __init__(self, facilities=None):
        self.facilities = facilities or []

    async def search_nearby(self, lat: float, lon: float, radius_meters: int, facility_type=None):
        return self.facilities

class MockFacilityRepository(BaseFacilityRepository):
    def __init__(self, facilities=None):
        self.facilities = facilities or []

    async def find_facilities(self, lat: float, lon: float, radius_km: float, facility_type=None):
        min_lat, max_lat, min_lon, max_lon = HaversineCalculator.calculate_bounding_box(lat, lon, radius_km)
        return [
            f for f in self.facilities
            if min_lat <= f.latitude <= max_lat and min_lon <= f.longitude <= max_lon
            and (facility_type is None or f.type == facility_type)
        ]

    async def save_facility(self, facility: HealthcareFacility) -> HealthcareFacility:
        self.facilities.append(facility)
        return facility

class MockLabRepository(BaseLabRepository):
    def __init__(self):
        self.saved_batches = []

    async def save_lab_records(self, user_id: str, consultation_id, records: list) -> list:
        self.saved_batches.append((user_id, consultation_id, records))
        return [f"rec-{i}" for i in range(len(records))]


    async def get_user_lab_history(self, user_id: str, limit: int = 10):
        return []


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

class MockKnowledgeRepository(BaseKnowledgeRepository):
    def __init__(self, chunks=None):
        self._chunks = chunks or []
        self.saved_messages = []

    async def match_guidelines(self, query_embedding, match_threshold=0.4, match_count=4, filter_topic=None):
        return self._chunks[:match_count]

    async def save_chat_message(
        self, consultation_id: str, sender: str, message_text: str,
        citation_metadata: list, interaction_metadata=None,
    ) -> str:
        msg_id = f"msg-{len(self.saved_messages) + 1}"
        self.saved_messages.append({
            "id": msg_id,
            "consultation_id": consultation_id,
            "sender": sender,
            "message_text": message_text,
            "citation_metadata": citation_metadata,
            "interaction_metadata": interaction_metadata or {},
        })
        return msg_id

    async def get_consultation_messages(self, consultation_id: str):
        return [
            ClinicalChatMessage(
                id=m["id"],
                consultation_id=m["consultation_id"],
                sender=m["sender"],
                message_text=m["message_text"],
                citation_metadata=m["citation_metadata"]
            )
            for m in self.saved_messages if m["consultation_id"] == consultation_id
        ]

    async def get_latest_consultation_id(self, user_id: str):
        return self.saved_messages[-1]["consultation_id"] if self.saved_messages else None

    async def get_consultation_status(self, consultation_id: str, user_id: str):
        from app.domain.entities.clinical_chat_session_status import ClinicalChatSessionStatus
        from app.domain.entities.triage import TriageUrgency
        return ClinicalChatSessionStatus(TriageUrgency.UNKNOWN, False)

class MockGeminiService:
    def __init__(self):
        self.embedding_called = False
        self.chat_called = False

    def generate_embedding(self, text: str):
        self.embedding_called = True
        return [0.01] * 768

    def generate_clinical_response(self, user_message: str, context_chunks: list, history=None):
        self.chat_called = True
        citation_text = ""
        if context_chunks:
            c = context_chunks[0]
            citation_text = f" Sesuai [R1] [{c.source_title}, {c.source_chapter}, Hal. {c.page_number}]."
        return f"Jawaban klinis terpercaya untuk: {user_message}.{citation_text}"

    def generate_lab_interpretation(self, abnormal_items: list, context_chunks=None) -> str:
        self.chat_called = True
        return "Simulasi interpretasi klinis AI: Terdapat nilai di luar batas rujukan normal."




class CleanArchitectureBackendTests(unittest.IsolatedAsyncioTestCase):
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

    async def test_triage_without_red_flags_is_not_falsely_labeled_green(self):
        """Teks dan dua parameter sederhana tidak cukup untuk menetapkan triase rendah."""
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
        self.assertNotIn("2 liter", result.recommended_action.lower())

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

        # Katalog hanya memberi informasi; tautan pembelian dinonaktifkan.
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

    async def test_clinical_chat_short_circuits_on_emergency(self):
        """Memastikan pesan darurat (Red Flag) langsung mengaktifkan protokol Ambulans 119."""
        triage_repo = MockTriageRepository()
        triage_use_case = EvaluateTriageUseCase(triage_repo)
        knowledge_repo = MockKnowledgeRepository()
        gemini_mock = MockGeminiService()

        chat_use_case = ConductClinicalChatUseCase(
            triage_use_case=triage_use_case,
            knowledge_repo=knowledge_repo,
            triage_repo=triage_repo,
            gemini_service=gemini_mock
        )

        inp = ClinicalChatInput(
            user_id="user-789",
            message="Tolong, dada sebelah kiri terasa nyeri dada tembus dan sesak napas berat",
            duration_days=1,
            pain_scale=10
        )

        output = await chat_use_case.execute(inp)

        self.assertTrue(output.is_emergency)
        self.assertEqual(output.urgency, TriageUrgency.RED)
        self.assertIn("119", output.reply)
        # Verifikasi LLM chat tidak dipanggil saat kedaruratan vital
        self.assertFalse(gemini_mock.chat_called)
        # Verifikasi audit trail pesan tersimpan (user + alert ai)
        self.assertEqual(len(knowledge_repo.saved_messages), 2)

    async def test_clinical_chat_retrieves_rag_and_cites_kmk1186(self):
        """Memastikan keluhan non-darurat memicu RAG KMK 1186 dan sitasi bab/halaman."""
        triage_repo = MockTriageRepository()
        triage_use_case = EvaluateTriageUseCase(triage_repo)
        sample_chunk = MedicalKnowledgeChunk(
            id="chunk-dbd-1",
            disease_name="Demam Berdarah Dengue (DBD)",
            icd_10_code="A91",
            topic_category="terapi",
            content_chunk="Tata Laksana DBD: Rehidrasi oralit dan Parasetamol. Dilarang keras NSAID.",
            source_title="KMK No. HK.01.07/MENKES/1186/2022",
            source_chapter="Bab IV: Penyakit Infeksi Tropis - DBD",
            page_number=91,
            source_url="https://jdih.kemkes.go.id",
            similarity=0.88
        )
        knowledge_repo = MockKnowledgeRepository(chunks=[sample_chunk])
        gemini_mock = MockGeminiService()

        chat_use_case = ConductClinicalChatUseCase(
            triage_use_case=triage_use_case,
            knowledge_repo=knowledge_repo,
            triage_repo=triage_repo,
            gemini_service=gemini_mock
        )

        inp = ClinicalChatInput(
            user_id="user-101",
            message="Anak saya demam 3 hari naik turun, ada bintik merah di kulit tangan",
            duration_days=3,
            pain_scale=4
        )

        output = await chat_use_case.execute(inp)

        self.assertFalse(output.is_emergency)
        self.assertTrue(gemini_mock.embedding_called)
        self.assertTrue(gemini_mock.chat_called)
        self.assertEqual(len(output.citations), 1)
        self.assertEqual(output.citations[0].source_title, "KMK No. HK.01.07/MENKES/1186/2022")
        self.assertEqual(output.citations[0].page_number, 91)
        self.assertIn("1186/2022", output.reply)
        self.assertEqual(len(knowledge_repo.saved_messages), 2)

    async def test_clinical_chat_supports_multisource_pharmacology_and_hyperlinks(self):
        """Memastikan pertanyaan farmakologi BPOM memicu data PIONAS beserta URL rujukan resmi."""
        triage_repo = MockTriageRepository()
        triage_use_case = EvaluateTriageUseCase(triage_repo)
        bpom_chunk = MedicalKnowledgeChunk(
            id="chunk-bpom-cipro",
            disease_name="Siprofloksasin (Ciprofloxacin)",
            icd_10_code="J01MA02",
            topic_category="farmakologi_bpom",
            content_chunk="Interaksi Kritis: Penyerapan siprofloksasin dihambat 90% bila diminum bersamaan dengan antasida aluminium/magnesium.",
            source_title="Pusat Informasi Obat Nasional (PIONAS) BPOM RI",
            source_chapter="Monografi Kuinolon: Siprofloksasin",
            page_number=4,
            source_url="https://pionas.pom.go.id",
            similarity=0.92
        )
        knowledge_repo = MockKnowledgeRepository(chunks=[bpom_chunk])
        gemini_mock = MockGeminiService()

        chat_use_case = ConductClinicalChatUseCase(
            triage_use_case=triage_use_case,
            knowledge_repo=knowledge_repo,
            triage_repo=triage_repo,
            gemini_service=gemini_mock
        )

        inp = ClinicalChatInput(
            user_id="user-202",
            message="Bolehkah saya minum ciprofloxacin bersamaan dengan obat maag antasida?",
            duration_days=1,
            pain_scale=0
        )

        output = await chat_use_case.execute(inp)

        self.assertFalse(output.is_emergency)
        self.assertEqual(len(output.citations), 1)
        self.assertEqual(output.citations[0].source_title, "Pusat Informasi Obat Nasional (PIONAS) BPOM RI")
        self.assertEqual(output.citations[0].source_url, "https://pionas.pom.go.id")

    def test_loinc_dictionary_evaluation_and_panic_thresholds(self):
        """Memastikan evaluasi LOINC Kemenkes mendeteksi rentang normal, low, high, dan panic."""
        entry_hb = find_loinc_entry("Hemoglobin darah")
        self.assertIsNotNone(entry_hb)
        self.assertEqual(entry_hb["loinc_code"], "718-7")

        # Normal test (14.5 g/dL male)
        stat_norm, is_panic, _, _ = evaluate_lab_value(entry_hb, 14.5, "male")
        self.assertEqual(stat_norm, LabValueStatus.NORMAL)
        self.assertFalse(is_panic)

        # Low test (9.0 g/dL male)
        stat_low, is_panic, _, _ = evaluate_lab_value(entry_hb, 9.0, "male")
        self.assertEqual(stat_low, LabValueStatus.LOW)
        self.assertFalse(is_panic)

        # UPK Kemenkes adult threshold: hemoglobin <= 5 g/dL.
        stat_panic, is_panic, _, _ = evaluate_lab_value(entry_hb, 5.0, "male", patient_age_years=18)
        self.assertEqual(stat_panic, LabValueStatus.PANIC)
        self.assertTrue(is_panic)

        # Trombosit panic test (15.000 /uL -> Kritis Kemenkes <= 20.000)
        entry_plt = find_loinc_entry("Trombosit")
        self.assertIsNotNone(entry_plt)
        stat_plt_panic, is_panic_plt, _, _ = evaluate_lab_value(entry_plt, 15000, "male", patient_age_years=18)
        self.assertEqual(stat_plt_panic, LabValueStatus.PANIC)
        self.assertTrue(is_panic_plt)

    def test_document_extractor_regex_parser(self):
        """Memastikan parser teks/markdown mengekstrak nama tes, angka (format Indo/Intl), dan unit."""
        extractor = DocumentExtractor()
        sample_markdown = """
        # LEMBAR HASIL LABORATORIUM KLINIK
        | Pemeriksaan | Hasil | Satuan | Nilai Rujukan |
        | --- | --- | --- | --- |
        | Hemoglobin | 14,2 | g/dL | 13.0 - 17.0 |
        | Trombosit | 150000 | /uL | 150000 - 450000 |
        | Glukosa Puasa | 115 | mg/dL | 70 - 100 |
        """
        items = extractor.parse_lab_text(sample_markdown, gender="male")
        self.assertEqual(len(items), 3)

        hb = next(it for it in items if it.loinc_code == "718-7")
        self.assertEqual(hb.extracted_value, 14.2)
        self.assertEqual(hb.status, LabValueStatus.NORMAL)

        plt = next(it for it in items if it.loinc_code == "777-3")
        self.assertEqual(plt.extracted_value, 150000.0)
        self.assertEqual(plt.status, LabValueStatus.NORMAL)

        glu = next(it for it in items if it.loinc_code == "1558-6")
        self.assertEqual(glu.extracted_value, 115.0)
        self.assertEqual(glu.status, LabValueStatus.HIGH)

        # Result must not be confused with its LOINC identifier or reference interval.
        hb_panic = extractor.parse_lab_text("Hemoglobin: 5 g/dL (13 - 17)", gender="male", patient_age_years=18)
        self.assertEqual(len(hb_panic), 1)
        self.assertEqual(hb_panic[0].extracted_value, 5.0)
        self.assertEqual(hb_panic[0].status, LabValueStatus.PANIC)
        self.assertEqual(extractor.parse_lab_text("Hemoglobin 718-7: 14.2 g/dL", gender="male")[0].extracted_value, 14.2)

        wbc = extractor.parse_lab_text("Leukosit: 7.5 x10^3/uL", gender="male")
        self.assertEqual(wbc[0].extracted_value, 7500.0)
        self.assertEqual(wbc[0].unit, "/uL")
        self.assertEqual(extractor.parse_lab_text("Hemoglobin: 140 g/L", gender="male")[0].extracted_value, 14.0)
        self.assertEqual(extractor.parse_lab_text("Hemoglobin: 8 (13 - 17)", gender="male"), [])
        self.assertEqual(extractor.parse_lab_text("Hemoglobin: 14.2", gender="male"), [])
        with self.assertRaisesRegex(ValueError, "Format angka.*ambigu"):
            extractor.parse_lab_text("Kreatinin: 1,234 mg/dL", gender="male")
        # Dotted thousands are unambiguous for direct per-microliter cell counts.
        self.assertEqual(
            extractor.parse_lab_text("Trombosit: 150.000 /uL", gender="male")[0].extracted_value,
            150000.0,
        )

        # Column order must not change which value is treated as the measurement.
        reordered_table = """| Hasil | Nilai Rujukan | Satuan | Pemeriksaan |
| 5 | 13 - 17 | g/dL | Hemoglobin |
"""
        table_items = extractor.parse_lab_text(reordered_table, gender="male", patient_age_years=18)
        self.assertEqual(len(table_items), 1)
        self.assertEqual(table_items[0].extracted_value, 5.0)
        self.assertEqual(table_items[0].status, LabValueStatus.PANIC)
        with self.assertRaisesRegex(ValueError, "tidak dapat dipetakan dengan aman"):
            extractor.parse_lab_text(
                "| Pemeriksaan | Hasil | Satuan | Nilai Rujukan |\n"
                "| Hemoglobin | 7 | g/dL | 13 - 17 | stray |",
                gender="male",
            )
        with self.assertRaisesRegex(ValueError, "tidak dapat dipetakan dengan aman"):
            extractor.parse_lab_text(
                "| Pemeriksaan | Hasil | Result | Satuan |\n"
                "| Hemoglobin | 7 | 8 | g/dL |",
                gender="male",
            )

    async def test_normalize_lab_report_use_case_execution(self):
        """Memastikan NormalizeLabReportUseCase mengagregasi status, mendeteksi panic, RAG Kemenkes, dan persistensi."""
        extractor = DocumentExtractor()
        lab_repo = MockLabRepository()
        kemenkes_chunk = MedicalKnowledgeChunk(
            id="chunk-lab-plt",
            disease_name="Trombosit (Platelet Count) [LOINC: 777-3]",
            icd_10_code="777-3",
            topic_category="interpretasi_lab_kemenkes",
            content_chunk="Trombosit < 20.000 /uL adalah nilai kritis gawat darurat risiko perdarahan spontan Kemenkes.",
            source_title="Pedoman Interpretasi Data Klinik Kemenkes RI",
            source_chapter="Bab II: Hematologi - Trombosit & Hemostasis",
            page_number=22,
            source_url="https://farmalkes.kemkes.go.id/2014/12/pedoman-interpretasi-data-klinik/",
            similarity=0.95
        )
        knowledge_repo = MockKnowledgeRepository(chunks=[kemenkes_chunk])
        gemini_mock = MockGeminiService()
        use_case = NormalizeLabReportUseCase(
            extractor=extractor,
            lab_repo=lab_repo,
            knowledge_repo=knowledge_repo,
            gemini_service=gemini_mock
        )

        # Kasus suspek Dengue berat / ITP dengan Trombosit 15.000 (Panic)
        raw_text = """
        Hemoglobin: 10.5 g/dL
        Leukosit: 3200 /uL
        Trombosit: 15000 /uL
        """
        inp = LabScanInput(
            user_id="user-patient-888",
            raw_text=raw_text,
            gender="male",
            patient_age_years=35,
        )
        res = await use_case.execute(inp)

        self.assertEqual(res.total_tests, 3)
        self.assertEqual(res.panic_count, 1)
        self.assertTrue(res.has_panic_alert)
        self.assertFalse(gemini_mock.chat_called)
        self.assertIn("nilai laboratorium kritis pada Trombosit", res.clinical_summary)
        self.assertEqual(len(lab_repo.saved_batches), 1)
        self.assertEqual(len(lab_repo.saved_batches[0][2]), 3)
        self.assertEqual(len(res.citations), 1)
        self.assertEqual(res.citations[0].source_title, "Pedoman Interpretasi Data Klinik Kemenkes RI")
        self.assertEqual(res.citations[0].page_number, 22)

    def test_dermascan_taxonomy_and_abcde_evaluation(self):
        """Memastikan kamus HAM10000 7-kelas lengkap dan formula ABCDE mengevaluasi risiko dengan presisi."""
        self.assertEqual(len(HAM10000_TAXONOMY), 7)
        self.assertIn("mel", HAM10000_TAXONOMY)
        self.assertEqual(HAM10000_TAXONOMY["mel"]["risk_level"], LesionRiskLevel.HIGH)

        # Tiga temuan visual positif perlu dinilai klinisi; diameter dan perubahan
        # lintas waktu tidak dapat ditentukan dari satu foto.
        risk_high, eval_high = evaluate_abcde_risk(
            asymmetry_detected=True,
            border_irregular=True,
            color_count=3,
            detected_colors=["black", "dark brown", "reddish"],
            diameter_mm=None,
            evolving_signs=None
        )
        self.assertEqual(risk_high, LesionRiskLevel.HIGH)
        self.assertTrue(eval_high.asymmetry_detected)
        self.assertTrue(eval_high.border_irregular)
        self.assertIsNone(eval_high.evolving_signs)
        self.assertIsNone(eval_high.estimated_diameter_mm)

        # Evaluasi tahi lalat jinak (Nevus simetris, berbatas tegas, 1 warna, kecil)
        risk_low, eval_low = evaluate_abcde_risk(
            asymmetry_detected=False,
            border_irregular=False,
            color_count=1,
            detected_colors=["uniform brown"],
            diameter_mm=None,
            evolving_signs=None
        )
        self.assertEqual(risk_low, LesionRiskLevel.UNKNOWN)
        self.assertFalse(eval_low.asymmetry_detected)
        self.assertFalse(eval_low.border_irregular)
        self.assertIsNone(eval_low.evolving_signs)

    def test_dermascan_heatmap_generator_quality_gate(self):
        """Memastikan pemeriksaan citra dan penanda kotak fokus berjalan."""
        import io
        from PIL import Image

        # 1. Cek gambar gelap gulita (underexposed) -> Harus ditolak
        dark_img = Image.new("RGB", (224, 224), (10, 10, 10))
        is_ok, msg = HeatmapGenerator.check_image_quality(dark_img)
        self.assertFalse(is_ok)
        self.assertIn("terlalu gelap", msg)

        # 2. Cek gambar lesi normal dengan kontras -> Harus diterima
        skin_img = Image.new("RGB", (224, 224), (220, 175, 150))
        # Draw dark spot
        from PIL import ImageDraw
        d = ImageDraw.Draw(skin_img)
        d.ellipse((70, 70, 150, 150), fill=(40, 20, 15))
        buf = io.BytesIO()
        skin_img.save(buf, format="JPEG")
        raw_bytes = buf.getvalue()

        sanitized_bytes, norm_img = HeatmapGenerator.strip_exif_and_normalize(raw_bytes)
        self.assertEqual(norm_img.size, (224, 224))
        is_ok_norm, msg_norm = HeatmapGenerator.check_image_quality(norm_img)
        self.assertTrue(is_ok_norm)

        tiny = Image.new("RGB", (20, 20), (220, 175, 150))
        tiny_buf = io.BytesIO()
        tiny.save(tiny_buf, format="JPEG")
        with self.assertRaisesRegex(ValueError, "Resolusi foto terlalu rendah"):
            HeatmapGenerator.strip_exif_and_normalize(tiny_buf.getvalue())

        # 3. Cek hasil penanda kotak fokus
        focal_box = (60, 60, 160, 160)
        focus_overlay_bytes = HeatmapGenerator.generate_focus_overlay(norm_img, focal_box)
        self.assertGreater(len(focus_overlay_bytes), 500)
        # Verifikasi format PNG
        self.assertTrue(focus_overlay_bytes.startswith(b"\x89PNG\r\n\x1a\n"))

    async def test_dermascan_analyze_skin_lesion_use_case_melanoma(self):
        """Memastikan DermaScan menandai kotak fokus model dan menyematkan triase Kemenkes."""
        with open("data/sample_dermascan/sample_melanoma.jpg", "rb") as f:
            melanoma_bytes = f.read()

        skin_repo = MockSkinRepository()
        embedding_queries = []
        kemenkes_chunk = MedicalKnowledgeChunk(
            id="chunk-derma-mel",
            disease_name="Melanoma Maligna Kulit",
            icd_10_code="C43.9",
            topic_category="skrining_kanker_kulit",
            content_chunk="Pedoman Penanganan Melanoma Kemenkes: Deteksi dini ABCDE dan rujukan segera ke Sp.DVE untuk biopsi eksisi batas aman.",
            source_title="Panduan Praktik Klinis Penanganan Kanker Kulit Kemenkes RI",
            source_chapter="Bab III: Melanoma Maligna",
            page_number=14,
            source_url="https://kemkes.go.id/pnpk-kanker-kulit",
            similarity=0.96
        )
        knowledge_repo = MockKnowledgeRepository(chunks=[kemenkes_chunk])
        classifier = StubMelanomaClassifier()
        scan_storage = MockMedicalScanStorage()

        use_case = AnalyzeSkinLesionUseCase(
            classifier_gateway=classifier,
            skin_repository=skin_repo,
            knowledge_repository=knowledge_repo,
            embedding_generator=lambda query: (embedding_queries.append(query) or [0.01] * 768),
            image_processor=HeatmapGenerator(),
            scan_storage=scan_storage,
        )

        inp = SkinScanInput(
            user_id="user-patient-melanoma-01",
            image_bytes=melanoma_bytes,
            patient_notes="Tahi lalat terasa gatal dan tampak membesar dalam 2 bulan terakhir.",
            evolving_signs=True,
        )

        res = await use_case.execute(inp)

        self.assertIsNotNone(res.record_id)
        self.assertEqual(res.predicted_class, "Temuan kulit yang perlu diperiksa langsung")
        self.assertEqual(res.risk_level, LesionRiskLevel.HIGH)
        self.assertTrue(res.abcde.asymmetry_detected)
        self.assertTrue(res.abcde.border_irregular)
        self.assertTrue(res.abcde.evolving_signs)
        self.assertIn("tampak membesar", embedding_queries[0])
        self.assertIn("Tahi lalat terasa gatal", classifier.last_patient_context)
        self.assertIn("berubah dari waktu ke waktu: ya", classifier.last_patient_context)
        self.assertGreater(len(res.focus_overlay_base64), 100)
        self.assertIn("PRIORITAS PEMERIKSAAN", res.kemenkes_triage_guideline)
        self.assertIn("UU Kesehatan No. 17/2023", res.medical_disclaimer)
        self.assertEqual(len(skin_repo.saved_records), 1)
        self.assertEqual(skin_repo.saved_records[0].predicted_class, res.predicted_class)
        self.assertTrue(skin_repo.saved_records[0].image_path.endswith("/original.jpg"))
        self.assertTrue(skin_repo.saved_records[0].focus_overlay_path.endswith("/focus-overlay.png"))
        self.assertEqual(len(scan_storage.stored), 1)
        self.assertEqual(len(res.citations), 1)
        self.assertEqual(res.citations[0].source_chapter, "Bab III: Melanoma Maligna")

    async def test_dermascan_analyze_skin_lesion_use_case_rejection_on_invalid_image(self):
        """Memastikan input citra gelap gulita atau rusak memicu ValueError dengan pesan klinis yang jelas."""
        dark_image_bytes = bytes([0] * 500) # Corrupt / invalid
        use_case = AnalyzeSkinLesionUseCase(
            classifier_gateway=GeminiSkinClassifierGateway(api_key=None),
            skin_repository=MockSkinRepository(),
            image_processor=HeatmapGenerator()
        )

        inp = SkinScanInput(user_id="patient-err", image_bytes=dark_image_bytes)
        with self.assertRaises(Exception):
            await use_case.execute(inp)

    def test_dermascan_manifest_test_samples_integrity(self):
        """Memastikan seluruh berkas sampel ISIC/HAM10000 di data/sample_dermascan/ valid dan sinkron dengan manifest.json."""
        import json
        import os
        from PIL import Image

        manifest_path = "data/sample_dermascan/manifest.json"
        self.assertTrue(os.path.exists(manifest_path))

        with open(manifest_path, "r") as f:
            manifest = json.load(f)

        self.assertEqual(manifest["total_samples"], len(manifest["samples"]))
        for item in manifest["samples"]:
            img_path = os.path.join("data/sample_dermascan", item["filename"])
            self.assertTrue(os.path.exists(img_path), f"File {img_path} tidak ditemukan!")
            # Verifikasi gambar valid dibuka PIL
            with Image.open(img_path) as im:
                self.assertGreaterEqual(im.width, 100)
                self.assertGreaterEqual(im.height, 100)

    def test_woundscan_taxonomy_and_first_aid_steps(self):
        """Memastikan kamus WOUND_TAXONOMY lengkap dan langkah First Aid anti-mitos terbentuk secara medis."""
        self.assertTrue({
            "abrasion", "minor_wound", "not_wound",
            "burn_degree_1", "burn_degree_2", "burn_degree_3",
            "cut_superficial", "cut_deep", "puncture_wound",
            "infected_wound", "diabetic_ulcer",
        }.issubset(WOUND_TAXONOMY))
        self.assertIn("burn_degree_2", WOUND_TAXONOMY)
        self.assertEqual(WOUND_TAXONOMY["burn_degree_3"]["emergency_level"], "red")
        self.assertTrue(WOUND_TAXONOMY["puncture_wound"]["tetanus_risk"])

        # Uji Anti-Mitos Kemenkes
        self.assertTrue(any("pasta gigi" in w.lower() for w in ANTI_MYTH_WARNINGS))
        self.assertTrue(any("es" in w.lower() for w in ANTI_MYTH_WARNINGS))

        # Uji generate_first_aid_steps untuk luka bakar derajat 2
        steps_b2 = generate_first_aid_steps("burn_degree_2", infection_signs=False, tetanus_risk=False)
        self.assertGreaterEqual(len(steps_b2), 3)
        self.assertTrue(any("air sejuk mengalir" in s.instruction.lower() for s in steps_b2))
        self.assertTrue(any(s.is_do_not for s in steps_b2))
        burn_guidance = " ".join(step.instruction for step in steps_b2).lower()
        self.assertNotIn("silver sulfadiazine", burn_guidance)
        self.assertNotIn("antibiotik", burn_guidance)
        puncture_guidance = " ".join(
            step.instruction for step in generate_first_aid_steps("puncture_wound", tetanus_risk=True)
        ).lower()
        self.assertIn("riwayat imunisasi", puncture_guidance)
        self.assertNotIn("wajib suntik", puncture_guidance)
        self.assertNotIn("<24 jam", puncture_guidance)

    async def test_woundscan_analyze_wound_use_case_burn_degree_2(self):
        """Memastikan pola luka bakar dikenali tanpa mengarang fase serta memberi first aid resmi."""
        with open("data/sample_woundscan/sample_burn_degree2.jpg", "rb") as f:
            b2_bytes = f.read()

        wound_repo = MockWoundRepository()
        kemenkes_chunk = MedicalKnowledgeChunk(
            id="chunk-wound-burn",
            disease_name="Tata Laksana Kedaruratan Luka Bakar Akut",
            icd_10_code="T30.0",
            topic_category="tatalaksana_luka_kemenkes",
            content_chunk="Dinginkan dengan air sejuk mengalir sekitar 20 menit bila aman. Jangan pecahkan bula luka bakar.",
            source_title="PNPK Tata Laksana Luka Bakar Kemenkes RI",
            source_chapter="Bab II: Pertolongan Pertama",
            page_number=12,
            source_url="https://kemkes.go.id/pnpk-tatalaksana-luka-bakar",
            similarity=0.95
        )
        knowledge_repo = MockKnowledgeRepository(chunks=[kemenkes_chunk])
        classifier = StubWoundClassifier()
        scan_storage = MockMedicalScanStorage()
        embedding_queries = []

        use_case = AnalyzeWoundUseCase(
            classifier_gateway=classifier,
            wound_repository=wound_repo,
            knowledge_repository=knowledge_repo,
            embedding_generator=lambda query: (embedding_queries.append(query) or [0.01] * 768),
            image_processor=HeatmapGenerator(),
            scan_storage=scan_storage,
        )

        inp = WoundScanInput(
            user_id="user-patient-burn-02",
            image_bytes=b2_bytes,
            patient_notes="Tersiram air panas mendidih di tangan 30 menit lalu."
        )

        res = await use_case.execute(inp)

        self.assertIsNotNone(res.record_id)
        self.assertIn("Luka Bakar Derajat 2", res.wound_type)
        self.assertIsNone(res.healing_phase)
        self.assertIsNone(res.estimated_healing_min_days)
        self.assertIsNone(res.estimated_healing_max_days)
        self.assertIn("belum dapat ditentukan dari satu foto", res.clinical_summary.lower())
        self.assertIn("tersiram air panas", embedding_queries[0].lower())
        self.assertEqual(
            classifier.last_patient_context,
            "Tersiram air panas mendidih di tangan 30 menit lalu.",
        )
        self.assertIn("Catatan pasien ikut dipertimbangkan", res.clinical_summary)
        self.assertEqual(res.emergency_level, "yellow")
        self.assertIn("UU Kesehatan No. 17/2023", res.medical_disclaimer)
        self.assertGreater(len(res.first_aid_steps), 2)
        self.assertEqual(len(wound_repo.saved_records), 1)
        self.assertEqual(wound_repo.saved_records[0].emergency_level, "yellow")
        self.assertFalse(wound_repo.saved_records[0].tetanus_risk)
        self.assertEqual(wound_repo.saved_records[0].clinical_summary, res.clinical_summary)
        self.assertTrue(wound_repo.saved_records[0].image_path.endswith("/original.jpg"))
        self.assertEqual(len(scan_storage.stored), 1)
        self.assertEqual(len(res.citations), 1)
        self.assertEqual(res.citations[0].source_title, "PNPK Tata Laksana Luka Bakar Kemenkes RI")

    async def test_woundscan_analyze_wound_use_case_infected_wound(self):
        """Memastikan luka dengan nanah terdeteksi sebagai infection_signs=True dengan instruksi dokter."""
        with open("data/sample_woundscan/sample_infected_wound.jpg", "rb") as f:
            inf_bytes = f.read()

        wound_repo = MockWoundRepository()
        classifier = StubWoundClassifier(wound_key="infected_wound", infection=True, tetanus=True)
        use_case = AnalyzeWoundUseCase(
            classifier_gateway=classifier,
            wound_repository=wound_repo,
            image_processor=HeatmapGenerator()
        )

        inp = WoundScanInput(user_id="patient-inf", image_bytes=inf_bytes)
        res = await use_case.execute(inp)

        self.assertTrue(res.infection_signs)
        self.assertTrue(res.tetanus_risk)
        self.assertIn("foto tidak dapat memastikan diagnosis", res.clinical_summary.lower())
        self.assertIn("riwayat imunisasi", res.clinical_summary.lower())
        self.assertEqual(wound_repo.saved_records[0].emergency_level, "yellow")
        self.assertTrue(wound_repo.saved_records[0].tetanus_risk)

    async def test_woundscan_analyze_wound_rejection_on_invalid_image(self):
        """Memastikan berkas foto rusak/gelap ditolak dengan pesan klinis yang jelas."""
        dark_bytes = bytes([0] * 500)
        use_case = AnalyzeWoundUseCase(
            classifier_gateway=GeminiWoundClassifierGateway(api_key=None),
            wound_repository=MockWoundRepository(),
            image_processor=HeatmapGenerator()
        )
        inp = WoundScanInput(user_id="patient-err", image_bytes=dark_bytes)
        with self.assertRaises(Exception):
            await use_case.execute(inp)

    def test_woundscan_manifest_test_samples_integrity(self):
        """Memastikan seluruh sampel citra luka di data/sample_woundscan/ valid dan sinkron dengan manifest.json."""
        import json
        import os
        from PIL import Image

        manifest_path = "data/sample_woundscan/manifest.json"
        self.assertTrue(os.path.exists(manifest_path))

        with open(manifest_path, "r") as f:
            manifest = json.load(f)

        self.assertEqual(manifest["total_samples"], len(manifest["samples"]))
        for item in manifest["samples"]:
            img_path = os.path.join("data/sample_woundscan", item["filename"])
            self.assertTrue(os.path.exists(img_path), f"File {img_path} tidak ditemukan!")
            with Image.open(img_path) as im:
                self.assertGreaterEqual(im.width, 100)
                self.assertGreaterEqual(im.height, 100)

    # =========================================================================
    # FITUR 5: RADAR APOTEK & FASKES TERDEKAT BPOM / OPENSTREETMAP TESTS
    # =========================================================================

    def test_radar_haversine_calculator_accuracy(self):
        """Memastikan jarak geodesik Haversine presisi tanpa mengklaim waktu tempuh jalan."""
        # Jarak dari Monas (-6.1754, 106.8272) ke RSCM (-6.1973, 106.8488)
        monas_lat, monas_lon = -6.1754, 106.8272
        rscm_lat, rscm_lon = -6.1973, 106.8488

        dist_km = HaversineCalculator.calculate_distance(monas_lat, monas_lon, rscm_lat, rscm_lon)
        self.assertGreaterEqual(dist_km, 3.0)
        self.assertLessEqual(dist_km, 3.8)

        # Bounding Box 5 km
        min_lat, max_lat, min_lon, max_lon = HaversineCalculator.calculate_bounding_box(monas_lat, monas_lon, 5.0)
        self.assertTrue(min_lat <= rscm_lat <= max_lat)
        self.assertTrue(min_lon <= rscm_lon <= max_lon)

    async def test_radar_bpom_drug_guard_and_deep_links(self):
        """Memastikan BPOM Drug Guard mengunci obat keras dan menyediakan tautan resmi untuk obat bebas."""
        mock_fac_repo = MockFacilityRepository([])
        mock_osm_gw = MockOverpassGateway([])
        medicine_repo = MockMedicineRepository([
            Medicine(1, "Parasetamol 500 mg", ["Sanmol"], DrugClass.BEBAS,
                     "Demam", "Sesuai kemasan", None, None, "parasetamol", False),
            Medicine(2, "Amoksisilin 500 mg", ["Amoxsan"], DrugClass.KERAS,
                     "Sesuai resep", "Sesuai resep", "Alergi penisilin", "Resep", "amoksisilin", True),
            Medicine(3, "Salep Perak Sulfadiazin", [], DrugClass.KERAS,
                     "Sesuai resep", "Sesuai resep", None, "Resep", "sulfadiazin", True),
        ])
        use_case = FindNearbyFacilitiesUseCase(
            facility_repo=mock_fac_repo,
            osm_gateway=mock_osm_gw,
            medicine_repo=medicine_repo,
        )

        test_medicines = [
            "Parasetamol",
            "Amoksisilin",
            "Salep Perak Sulfadiazin",
            "Obat tanpa identitas"
        ]

        inp = RadarQueryInput(
            latitude=-6.2088,
            longitude=106.8456,
            radius_km=5.0,
            medicine_keywords=test_medicines
        )

        res = await use_case.execute(inp)
        self.assertEqual(len(res.recommended_medicines), 4)

        med_map = {m.generic_name: m for m in res.recommended_medicines}

        # Semua tautan pembelian ditahan sampai ada impor produk BPOM terverifikasi.
        para = med_map["Parasetamol 500 mg"]
        self.assertEqual(para.drug_class, "Bebas")
        self.assertFalse(para.can_purchase_online)
        self.assertFalse(para.is_prescription_required)
        self.assertIsNone(para.k24klik_url)
        self.assertIsNone(para.goapotik_url)

        # Amoxicillin (Keras / Antibiotik)
        amox = med_map["Amoksisilin 500 mg"]
        self.assertEqual(amox.drug_class, "Keras")
        self.assertFalse(amox.can_purchase_online)
        self.assertTrue(amox.is_prescription_required)
        self.assertIsNone(amox.k24klik_url)
        self.assertIsNone(amox.goapotik_url)
        self.assertIn("apoteker/dokter", amox.regulatory_notice)

        # Salep Perak Sulfadiazin (Keras)
        ssd = med_map["Salep Perak Sulfadiazin"]
        self.assertEqual(ssd.drug_class, "Keras")
        self.assertFalse(ssd.can_purchase_online)
        self.assertTrue(ssd.is_prescription_required)
        self.assertIsNone(ssd.k24klik_url)

        unknown = med_map["Obat tanpa identitas"]
        self.assertEqual(unknown.drug_class, "Belum terverifikasi")
        self.assertFalse(unknown.can_purchase_online)
        self.assertFalse(unknown.is_prescription_required)
        self.assertIsNone(unknown.k24klik_url)

        from app.infrastructure.database.supabase_medicine_repository import SupabaseMedicineRepository
        catalog = SupabaseMedicineRepository(None)
        self.assertIsNone(catalog._map_row_to_entity({"generic_name": "obat tanpa golongan"}))
        self.assertIsNone(catalog._map_row_to_entity({
            "generic_name": "data kategori rusak", "drug_class": "kategori-tidak-valid",
            "is_prescription_required": False,
        }))

    async def test_radar_nominatim_geocoder_known_cities(self):
        """Memastikan pencarian alamat teks (geocoding) mengembalikan koordinat GPS akurat."""
        gateway = NominatimGeocodingGateway()
        use_case = GeocodeAddressUseCase(geocoding_gateway=gateway)

        # Tes kota besar Indonesia dari kamus terverifikasi (toleransi centroid 0.05 derajat ~ 5 km)
        res_jkt = await use_case.execute(GeocodeInput(query="Jakarta Selatan"))
        self.assertAlmostEqual(res_jkt.latitude, -6.2615, delta=0.05)
        self.assertAlmostEqual(res_jkt.longitude, 106.8106, delta=0.05)

        res_sby = await use_case.execute(GeocodeInput(query="Surabaya"))
        self.assertAlmostEqual(res_sby.latitude, -7.2575, delta=0.05)
        self.assertAlmostEqual(res_sby.longitude, 112.7521, delta=0.05)


    async def test_radar_find_nearby_hybrid_facilities_sorting(self):
        """Memastikan pencarian hybrid menggabungkan faskes, menyaring radius, dan mengurutkan terdekat (ASC)."""
        # User di Salemba
        user_lat, user_lon = -6.1950, 106.8500

        local_fac = HealthcareFacility(
            id="f-salemba-1",
            name="Apotek Kimia Farma Salemba",
            type=FacilityType.PHARMACY,
            is_24_hours=True,
            has_emergency_room=False,
            phone_number="021-3909772",
            address="Jl. Salemba Raya",
            latitude=-6.1945,
            longitude=106.8512
        )
        local_rscm = HealthcareFacility(
            id="f-rscm-1",
            name="RSUP Dr. Cipto Mangunkusumo (RSCM)",
            type=FacilityType.HOSPITAL,
            is_24_hours=True,
            has_emergency_room=True,
            phone_number="021-1500115",
            address="Jl. Diponegoro",
            latitude=-6.1973,
            longitude=106.8488
        )
        osm_fac = HealthcareFacility(
            id="osm-101",
            name="Klinik Pratama Cikini",
            type=FacilityType.CLINIC,
            is_24_hours=False,
            has_emergency_room=False,
            phone_number=None,
            address="Jl. Cikini Raya",
            latitude=-6.1912,
            longitude=106.8398
        )
        # Fasilitas jauh di Bandung (harus tereliminasi oleh radius 5 km)
        far_fac = HealthcareFacility(
            id="f-far-1",
            name="RSUP Dr. Hasan Sadikin",
            type=FacilityType.HOSPITAL,
            is_24_hours=True,
            has_emergency_room=True,
            phone_number=None,
            address="Bandung",
            latitude=-6.8974,
            longitude=107.5979
        )

        mock_fac_repo = MockFacilityRepository([local_fac, local_rscm, far_fac])
        mock_osm_gw = MockOverpassGateway([osm_fac])

        use_case = FindNearbyFacilitiesUseCase(
            facility_repo=mock_fac_repo,
            osm_gateway=mock_osm_gw
        )

        inp = RadarQueryInput(
            latitude=user_lat,
            longitude=user_lon,
            radius_km=5.0
        )

        res = await use_case.execute(inp)

        # 3 fasilitas harus masuk, far_fac tereliminasi
        self.assertEqual(res.total_found, 3)
        self.assertNotIn("RSUP Dr. Hasan Sadikin", [f.name for f in res.facilities])

        # Urutan harus terurut membesar (jarak terdekat dahulu)
        distances = [f.distance_km for f in res.facilities]
        self.assertEqual(distances, sorted(distances))
        self.assertTrue(all(f.estimated_duration_mins is None for f in res.facilities))

        # Status IGD tidak diasumsikan dari tipe fasilitas atau data fixture.
        self.assertIsNone(res.emergency_facility)

    async def test_radar_asgi_endpoint_integration(self):
        """Memastikan kegagalan kedua sumber fasilitas tidak terlihat sebagai pencarian kosong."""
        from app.main import app
        from httpx import AsyncClient, ASGITransport
        from app.presentation.patient_security import get_current_user_id
        from app.presentation.dependencies import get_consume_patient_rate_limit_use_case
        from app.presentation.dependencies import get_patient_consent_use_case
        from app.presentation.dependencies import (
            get_find_nearby_facilities_use_case,
            get_geocode_address_use_case,
        )
        from unittest.mock import AsyncMock
        from types import SimpleNamespace

        async def current_user():
            return "test-patient-user-001"

        async def rate_limiter():
            from types import SimpleNamespace
            from unittest.mock import AsyncMock
            return SimpleNamespace(execute=AsyncMock(return_value=0))

        async def consent_status():
            from types import SimpleNamespace
            from unittest.mock import AsyncMock
            return SimpleNamespace(execute=AsyncMock(return_value=SimpleNamespace(notice_version="test", accepted_at="now")))

        async def failing_radar_use_case():
            return FindNearbyFacilitiesUseCase(
                facility_repo=SimpleNamespace(
                    find_facilities=AsyncMock(side_effect=RuntimeError("offline")),
                ),
                osm_gateway=SimpleNamespace(
                    search_nearby=AsyncMock(side_effect=RuntimeError("offline")),
                ),
            )

        async def deterministic_geocoder():
            return SimpleNamespace(
                execute=AsyncMock(return_value=SimpleNamespace(
                    latitude=-6.2, longitude=106.8, display_name="Jakarta",
                )),
            )

        previous_overrides = app.dependency_overrides.copy()
        self.addCleanup(lambda: (app.dependency_overrides.clear(), app.dependency_overrides.update(previous_overrides)))
        app.dependency_overrides[get_current_user_id] = current_user
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = rate_limiter
        app.dependency_overrides[get_patient_consent_use_case] = consent_status
        app.dependency_overrides[get_find_nearby_facilities_use_case] = failing_radar_use_case
        app.dependency_overrides[get_geocode_address_use_case] = deterministic_geocoder

        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Test POST /api/v1/radar/nearby
            nearby_payload = {
                "latitude": -6.1950,
                "longitude": 106.8500,
                "radius_km": 5.0,
                "medicine_keywords": ["Parasetamol", "Amoxicillin"]
            }
            resp = await client.post("/api/v1/radar/nearby", json=nearby_payload)
            # Offline/provider failures must not be reported as a successful empty search.
            self.assertEqual(resp.status_code, 503)

            # 2. Test GET /api/v1/radar/geocode
            resp_geo = await client.get("/api/v1/radar/geocode?q=Jakarta")
            self.assertEqual(resp_geo.status_code, 200)
            geo_data = resp_geo.json()
            self.assertIn("latitude", geo_data)
            self.assertIn("longitude", geo_data)

    # =========================================================================
    # FITUR 6: AUTO-GENERATED LEMBAR RME & SOAP PERMENKES NO. 24/2022 TESTS
    # =========================================================================

    async def test_soap_multimodal_compilation_and_synthesis(self):
        """Memastikan sintesis seluruh rekam data klinis (Chat, Lab, Derma, Wound) masuk ke S-O-A-P."""
        from app.domain.entities.soap_record import SoapMedicalRecord
        from app.application.dtos.soap_dtos import GenerateSoapInput
        from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
        from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository

        soap_repo = SupabaseSoapRepository()
        async def profile(user_id):
            return {
                "id": user_id,
                "full_name": "Pasien Uji",
                "birth_date": "1994-05-15",
                "gender": "male",
                "allergies": ["Amoxicillin (Penisilin)"],
                "chronic_conditions": ["Hipertensi Stage 1"],
            }
        async def consultation(_user_id, _consultation_id):
            return {
                "chief_complaint": "Demam tinggi 3 hari disertai nyeri sendi dan ruam merah",
                "urgency": "yellow",
                "is_emergency": False,
                "cited_sources": ["KMK No. HK.01.07/MENKES/1186/2022 Hal. 88 (DBD)"],
                "patient_messages": ["Demam tinggi tiga hari disertai nyeri sendi dan ruam merah."],
                "duration_days": 3,
                "pain_scale": 4,
            }
        soap_repo.get_patient_profile = profile
        soap_repo.get_consultation_data = consultation
        # Seed test lab and skin records to repository memory
        soap_repo.local_soap_records = {}

        use_case = GenerateSoapPreviewUseCase(soap_repository=soap_repo)
        inp = GenerateSoapInput(
            user_id="user-integration-001",
            consultation_id="cons-test-001",
            patient_latitude=-6.1950,
            patient_longitude=106.8500
        )

        res = await use_case.execute(inp)

        # 1. Subjective check
        self.assertIn("demam", res.subjective["chief_complaint"].lower())
        self.assertIn("Amoxicillin", res.subjective["allergies"][0])

        # 2. Objective check
        self.assertIn("vital_signs", res.objective)

        # 3. Assessment check
        self.assertIn("icd10", res.assessment["primary_diagnosis"])
        self.assertEqual(res.assessment["primary_diagnosis"]["icd10"], ICD10_NOT_ASSIGNED)
        self.assertIn("DBD", res.assessment["cited_guidelines"][0])

        # 4. Plan check
        self.assertEqual(res.plan["prescribed_medications"], [])
        self.assertEqual(res.plan["first_aid_and_care"], [])

    def test_soap_sha256_integrity_hash_and_privacy_masking(self):
        """Memastikan integritas dokumen medis terlindungi hash SHA-256 dan NIK disamarkan sesuai UU PDP."""
        from app.application.dtos.soap_dtos import GenerateSoapInput
        from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
        from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository

        soap_repo = SupabaseSoapRepository()
        use_case = GenerateSoapPreviewUseCase(soap_repository=soap_repo)
        inp = GenerateSoapInput(user_id="user-privacy-001")

        import asyncio
        res = asyncio.run(use_case.execute(inp))

        # Integritas Kriptografis SHA-256 (64 hex characters)
        self.assertEqual(len(res.integrity_hash_sha256), 64)
        self.assertTrue(all(c in "0123456789abcdef" for c in res.integrity_hash_sha256))

        # Belum ada verifikasi daring; jangan menerbitkan URL atau QR palsu.
        self.assertEqual(res.verification_url, "")

        self.assertEqual(res.patient_nik_masked, "Belum tersedia")

    async def test_soap_document_renderer_html_output(self):
        """Memastikan generator menghasilkan pratinjau SOAP yang tidak mengklaim sebagai dokumen resmi."""
        from app.application.dtos.soap_dtos import GenerateSoapInput, ExportSoapDocumentInput
        from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
        from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
        from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository

        soap_repo = SupabaseSoapRepository()
        preview_use_case = GenerateSoapPreviewUseCase(soap_repository=soap_repo)
        from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
        render_use_case = RenderSoapDocumentUseCase(soap_repository=soap_repo, renderer=MedicalDocumentRenderer())

        preview = await preview_use_case.execute(GenerateSoapInput(user_id="user-export-001"))

        export_res = await render_use_case.execute(
            ExportSoapDocumentInput(record_id=preview.record_id, user_id="user-export-001", format="html")
        )

        self.assertEqual(export_res.mime_type, "text/html")
        self.assertIn(preview.record_number, export_res.filename)
        self.assertIn("HEALTY / MEDICORE AI — PRATINJAU", export_res.content)
        self.assertIn("bukan RME resmi", export_res.content)
        self.assertIn("[S] Subjective", export_res.content)
        self.assertIn("[O] Objective", export_res.content)
        self.assertIn("[A] Assessment", export_res.content)
        self.assertIn("[P] Plan", export_res.content)
        self.assertIn("Belum ada tanda tangan atau verifikasi daring", export_res.content)

    def test_soap_export_rejects_unimplemented_pdf_format(self):
        from pydantic import ValidationError
        from app.presentation.api.v1.schemas.soap_schemas import SoapExportRequest

        with self.assertRaises(ValidationError):
            SoapExportRequest(record_id="record-001", format="pdf")

    async def test_soap_asgi_endpoints_integration(self):
        """Memastikan endpoint live FastAPI /api/v1/soap/preview dan /export berjalan sukses (HTTP 200)."""
        from app.main import app
        from httpx import AsyncClient, ASGITransport

        from app.presentation.patient_security import get_current_user_id, get_patient_access
        from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
        from app.presentation.dependencies import (
            get_generate_soap_preview_use_case,
            get_render_soap_document_use_case,
            get_consume_patient_rate_limit_use_case,
            get_patient_consent_use_case,
        )
        from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
        from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
        from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
        from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
        async def current_user():
            return "test-patient-user-001"

        async def rate_limiter():
            from types import SimpleNamespace
            from unittest.mock import AsyncMock
            return SimpleNamespace(execute=AsyncMock(return_value=0))

        async def consent_status():
            from types import SimpleNamespace
            from unittest.mock import AsyncMock
            return SimpleNamespace(execute=AsyncMock(return_value=SimpleNamespace(notice_version="test", accepted_at="now")))
        previous_overrides = app.dependency_overrides.copy()
        self.addCleanup(lambda: (app.dependency_overrides.clear(), app.dependency_overrides.update(previous_overrides)))
        app.dependency_overrides[get_current_user_id] = current_user
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = rate_limiter
        app.dependency_overrides[get_patient_consent_use_case] = consent_status
        async def patient_access():
            return AuthorizePatientAccessUseCase(None)
        app.dependency_overrides[get_patient_access] = patient_access
        test_repository = SupabaseSoapRepository()
        async def latest_screening_record(_user_id):
            return {
                "user_id": "test-patient-user-001",
                "id": "screening-fixture-001",
                "module_title": "Skrining contoh",
                "risk_level": "low",
                "score": 1,
                "title": "Hasil skrining contoh",
                "summary": "Data fixture untuk memastikan SOAP mengandung sumber klinis.",
                "answers": {},
                "triggered_rules": [],
                "red_flags": [],
            }
        test_repository.get_latest_screening_record = latest_screening_record
        async def preview_use_case():
            return GenerateSoapPreviewUseCase(test_repository)
        async def render_use_case():
            return RenderSoapDocumentUseCase(test_repository, MedicalDocumentRenderer())
        app.dependency_overrides[get_generate_soap_preview_use_case] = preview_use_case
        app.dependency_overrides[get_render_soap_document_use_case] = render_use_case
        transport = ASGITransport(app=app)
        async with AsyncClient(transport=transport, base_url="http://test") as client:
            # 1. Preview SOAP
            preview_payload = {
                "user_id": "test-patient-user-001"
            }
            resp_preview = await client.post("/api/v1/soap/preview", json=preview_payload)
            self.assertEqual(resp_preview.status_code, 200)
            data_preview = resp_preview.json()

            self.assertIn("record_id", data_preview)
            self.assertIn("subjective", data_preview)
            self.assertIn("objective", data_preview)
            self.assertIn("assessment", data_preview)
            self.assertIn("plan", data_preview)
            rec_id = data_preview["record_id"]

            # 2. Export Document
            export_payload = {
                "record_id": rec_id,
                "format": "html"
            }
            resp_export = await client.post("/api/v1/soap/export", json=export_payload)
            self.assertEqual(resp_export.status_code, 200)
            data_export = resp_export.json()
            self.assertEqual(data_export["mime_type"], "text/html")
            self.assertIn("Resume_Medis_", data_export["filename"])
            self.assertIn("HEALTY", data_export["content"])




if __name__ == "__main__":
    unittest.main()



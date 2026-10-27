from functools import lru_cache
from app.infrastructure.database.supabase_client import SupabaseClient
from app.infrastructure.database.supabase_medicine_repository import SupabaseMedicineRepository
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository
from app.infrastructure.database.supabase_knowledge_repository import SupabaseKnowledgeRepository
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase

from app.infrastructure.database.supabase_lab_repository import SupabaseLabRepository
from app.infrastructure.ocr.document_extractor import DocumentExtractor
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase

@lru_cache()
def get_supabase_client() -> SupabaseClient:
    return SupabaseClient()

@lru_cache()
def get_gemini_service() -> GeminiClinicalService:
    return GeminiClinicalService()

@lru_cache()
def get_document_extractor() -> DocumentExtractor:
    return DocumentExtractor()

def get_triage_repository() -> SupabaseTriageRepository:
    client = get_supabase_client()
    return SupabaseTriageRepository(client)

def get_medicine_repository() -> SupabaseMedicineRepository:
    client = get_supabase_client()
    return SupabaseMedicineRepository(client)

def get_knowledge_repository() -> SupabaseKnowledgeRepository:
    client = get_supabase_client()
    return SupabaseKnowledgeRepository(client)

def get_lab_repository() -> SupabaseLabRepository:
    client = get_supabase_client()
    return SupabaseLabRepository(client)

def get_triage_use_case() -> EvaluateTriageUseCase:
    repo = get_triage_repository()
    return EvaluateTriageUseCase(repo)

def get_search_medicines_use_case() -> SearchMedicinesUseCase:
    repo = get_medicine_repository()
    return SearchMedicinesUseCase(repo)

def get_clinical_chat_use_case() -> ConductClinicalChatUseCase:
    triage_use_case = get_triage_use_case()
    knowledge_repo = get_knowledge_repository()
    triage_repo = get_triage_repository()
    gemini_service = get_gemini_service()
    return ConductClinicalChatUseCase(
        triage_use_case=triage_use_case,
        knowledge_repo=knowledge_repo,
        triage_repo=triage_repo,
        gemini_service=gemini_service
    )

def get_normalize_lab_report_use_case() -> NormalizeLabReportUseCase:
    extractor = get_document_extractor()
    lab_repo = get_lab_repository()
    knowledge_repo = get_knowledge_repository()
    gemini_service = get_gemini_service()
    return NormalizeLabReportUseCase(
        extractor=extractor,
        lab_repo=lab_repo,
        knowledge_repo=knowledge_repo,
        gemini_service=gemini_service
    )



from app.infrastructure.database.supabase_skin_repository import SupabaseSkinRepository
from app.infrastructure.vision.gemini_skin_classifier import GeminiSkinClassifierGateway
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase

def get_skin_repository() -> SupabaseSkinRepository:
    client = get_supabase_client()
    return SupabaseSkinRepository(client)

@lru_cache()
def get_skin_classifier_gateway() -> GeminiSkinClassifierGateway:
    return GeminiSkinClassifierGateway()

def get_analyze_skin_lesion_use_case() -> AnalyzeSkinLesionUseCase:
    classifier = get_skin_classifier_gateway()
    skin_repo = get_skin_repository()
    knowledge_repo = get_knowledge_repository()
    return AnalyzeSkinLesionUseCase(
        classifier_gateway=classifier,
        skin_repository=skin_repo,
        knowledge_repository=knowledge_repo
    )

from app.infrastructure.database.supabase_wound_repository import SupabaseWoundRepository
from app.infrastructure.vision.gemini_wound_classifier import GeminiWoundClassifierGateway
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase

def get_wound_repository() -> SupabaseWoundRepository:
    client = get_supabase_client()
    return SupabaseWoundRepository(client)

@lru_cache()
def get_wound_classifier_gateway() -> GeminiWoundClassifierGateway:
    return GeminiWoundClassifierGateway()

def get_analyze_wound_use_case() -> AnalyzeWoundUseCase:
    classifier = get_wound_classifier_gateway()
    wound_repo = get_wound_repository()
    knowledge_repo = get_knowledge_repository()
    return AnalyzeWoundUseCase(
        classifier_gateway=classifier,
        wound_repository=wound_repo,
        knowledge_repository=knowledge_repo
    )

# --- Fitur 5: Radar Faskes & Apotek BPOM / OpenStreetMap ---
from app.infrastructure.database.supabase_facility_repository import SupabaseFacilityRepository
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway
from app.infrastructure.spatial.nominatim_geocoding_gateway import NominatimGeocodingGateway
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.use_cases.geocode_address import GeocodeAddressUseCase

def get_facility_repository() -> SupabaseFacilityRepository:
    client = get_supabase_client()
    return SupabaseFacilityRepository(client)

@lru_cache()
def get_osm_gateway() -> OsmOverpassGateway:
    return OsmOverpassGateway()

@lru_cache()
def get_geocoding_gateway() -> NominatimGeocodingGateway:
    return NominatimGeocodingGateway()

def get_find_nearby_facilities_use_case() -> FindNearbyFacilitiesUseCase:
    fac_repo = get_facility_repository()
    osm_gw = get_osm_gateway()
    med_repo = get_medicine_repository()
    return FindNearbyFacilitiesUseCase(
        facility_repo=fac_repo,
        osm_gateway=osm_gw,
        medicine_repo=med_repo
    )

def get_geocode_address_use_case() -> GeocodeAddressUseCase:
    geo_gw = get_geocoding_gateway()
    return GeocodeAddressUseCase(geocoding_gateway=geo_gw)

# --- Fitur 6: Auto-Generated Lembar RME & SOAP Permenkes No. 24/2022 ---
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase

@lru_cache()
def get_soap_repository() -> SupabaseSoapRepository:
    client = get_supabase_client()
    return SupabaseSoapRepository(client)


def get_generate_soap_preview_use_case() -> GenerateSoapPreviewUseCase:
    soap_repo = get_soap_repository()
    radar_use_case = get_find_nearby_facilities_use_case()
    return GenerateSoapPreviewUseCase(soap_repository=soap_repo, radar_use_case=radar_use_case)

def get_render_soap_document_use_case() -> RenderSoapDocumentUseCase:
    soap_repo = get_soap_repository()
    return RenderSoapDocumentUseCase(soap_repository=soap_repo)



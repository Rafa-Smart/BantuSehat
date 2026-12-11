from functools import lru_cache
from app.core.config import get_settings
from app.composition.media import get_image_inspector
from app.application.ports.community_store import CommunityStore
from app.infrastructure.database.supabase_client import SupabaseClient
from app.infrastructure.database.supabase_community_store import SupabaseCommunityStore
from app.infrastructure.database.supabase_dose_repository import SupabaseDoseRepository
from app.application.use_cases.manage_dose_state import ManageDoseStateUseCase
from app.infrastructure.database.supabase_web_push_repository import SupabaseWebPushRepository
from app.infrastructure.notifications.web_push_client import WebPushClient
from app.application.use_cases.manage_web_notifications import ManageWebNotificationsUseCase
from app.application.use_cases.dispatch_consultation_notifications import DispatchConsultationNotificationsUseCase
from app.infrastructure.database.supabase_medicine_repository import SupabaseMedicineRepository
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository
from app.infrastructure.database.supabase_knowledge_repository import SupabaseKnowledgeRepository
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService
from app.infrastructure.ai.groq_clinical_service import GroqClinicalService
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.load_latest_clinical_chat_history import LoadLatestClinicalChatHistoryUseCase
from app.application.use_cases.delete_patient_account import DeletePatientAccountUseCase
from app.application.use_cases.consume_patient_rate_limit import ConsumePatientRateLimitUseCase
from app.application.use_cases.get_patient_consent import GetPatientConsentUseCase
from app.application.use_cases.record_patient_consent import RecordPatientConsentUseCase
from app.application.use_cases.withdraw_patient_consent import WithdrawPatientConsentUseCase
from app.application.use_cases.list_scan_history import (
    ListSkinScanHistoryUseCase,
    ListWoundScanHistoryUseCase,
)

from app.infrastructure.database.supabase_lab_repository import SupabaseLabRepository
from app.infrastructure.database.supabase_medical_scan_storage import SupabaseMedicalScanStorage
from app.infrastructure.database.supabase_patient_account_repository import SupabasePatientAccountRepository
from app.infrastructure.database.supabase_patient_rate_limit_repository import SupabasePatientRateLimitRepository
from app.infrastructure.database.supabase_patient_consent_repository import SupabasePatientConsentRepository
from app.infrastructure.ocr.document_extractor import DocumentExtractor
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase
from app.infrastructure.database.supabase_measurement_repository import SupabaseMeasurementRepository
from app.application.use_cases.manage_measurements import ManageMeasurementsUseCase
from app.application.use_cases.manage_account_label import ManageAccountLabelUseCase
from app.application.services.community_service import CommunityService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.infrastructure.database.supabase_account_label_repository import SupabaseAccountLabelRepository
from app.infrastructure.video.daily_client import DailyClient

@lru_cache()
def get_supabase_client() -> SupabaseClient:
    return SupabaseClient()

@lru_cache()
def get_community_store() -> CommunityStore:
    return SupabaseCommunityStore(get_supabase_client())

def get_manage_dose_state_use_case() -> ManageDoseStateUseCase:
    return ManageDoseStateUseCase(SupabaseDoseRepository(get_supabase_client()))

def get_manage_web_notifications_use_case() -> ManageWebNotificationsUseCase:
    settings = get_settings()
    client = get_supabase_client()
    return ManageWebNotificationsUseCase(
        SupabaseWebPushRepository(client), SupabaseTelegramProfileRepository(client),
        SupabaseDoseRepository(client),
        WebPushClient(settings.WEB_PUSH_VAPID_PRIVATE_KEY, settings.WEB_PUSH_VAPID_SUBJECT),
        settings.WEB_PUSH_VAPID_PUBLIC_KEY,
    )

def get_consultation_notification_dispatcher() -> DispatchConsultationNotificationsUseCase:
    settings = get_settings()
    client = get_supabase_client()
    return DispatchConsultationNotificationsUseCase(
        client, SupabaseWebPushRepository(client),
        TelegramBotClient(settings.TELEGRAM_BOT_TOKEN),
        WebPushClient(settings.WEB_PUSH_VAPID_PRIVATE_KEY, settings.WEB_PUSH_VAPID_SUBJECT),
        public_web_url=settings.PUBLIC_WEB_URL,
    )

def get_consultation_video_service() -> ConsultationVideoService:
    return ConsultationVideoService(
        CommunityService(get_community_store()),
        DailyClient(get_settings().DAILY_API_KEY),
    )

@lru_cache()
def get_gemini_service() -> BaseClinicalAIService:
    settings = get_settings()
    if getattr(settings, "GROQ_API_KEY", ""):
        return GroqClinicalService()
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

def get_measurement_repository() -> SupabaseMeasurementRepository:
    return SupabaseMeasurementRepository(get_supabase_client())

def get_manage_measurements_use_case() -> ManageMeasurementsUseCase:
    return ManageMeasurementsUseCase(get_measurement_repository())

def get_manage_account_label_use_case() -> ManageAccountLabelUseCase:
    return ManageAccountLabelUseCase(
        SupabaseAccountLabelRepository(get_supabase_client())
    )

@lru_cache()
def get_data_encryptor():
    from app.core.encryption import DataEncryptor
    return DataEncryptor.from_settings(get_settings())

def get_patient_profile_repository():
    from app.infrastructure.database.supabase_patient_profile_repository import SupabasePatientProfileRepository
    return SupabasePatientProfileRepository(get_supabase_client(), get_data_encryptor())

def get_manage_medical_profile_use_case():
    from app.application.use_cases.manage_medical_profile import ManageMedicalProfileUseCase
    return ManageMedicalProfileUseCase(
        get_patient_profile_repository(),
        telegram_repo=get_telegram_profile_repository(),
    )

def get_suggest_medical_terms_use_case():
    from app.application.use_cases.suggest_medical_terms import SuggestMedicalTermsUseCase
    from app.infrastructure.external.nlm_clinical_tables_client import NlmClinicalTablesClient
    return SuggestMedicalTermsUseCase(get_supabase_client(), NlmClinicalTablesClient())

def get_medical_scan_storage() -> SupabaseMedicalScanStorage:
    return SupabaseMedicalScanStorage(get_supabase_client())

def get_delete_patient_account_use_case() -> DeletePatientAccountUseCase:
    return DeletePatientAccountUseCase(
        SupabasePatientAccountRepository(get_supabase_client())
    )

def get_consume_patient_rate_limit_use_case() -> ConsumePatientRateLimitUseCase:
    return ConsumePatientRateLimitUseCase(
        SupabasePatientRateLimitRepository(get_supabase_client())
    )

def get_patient_consent_repository() -> SupabasePatientConsentRepository:
    return SupabasePatientConsentRepository(get_supabase_client())

def get_patient_consent_use_case() -> GetPatientConsentUseCase:
    return GetPatientConsentUseCase(get_patient_consent_repository())

def get_record_patient_consent_use_case() -> RecordPatientConsentUseCase:
    return RecordPatientConsentUseCase(get_patient_consent_repository())

def get_withdraw_patient_consent_use_case() -> WithdrawPatientConsentUseCase:
    return WithdrawPatientConsentUseCase(get_patient_consent_repository())

async def get_triage_use_case() -> EvaluateTriageUseCase:
    repo = get_triage_repository()
    return EvaluateTriageUseCase(repo)

async def get_search_medicines_use_case() -> SearchMedicinesUseCase:
    from app.infrastructure.external.openfda_medicine_client import OpenFdaMedicineClient
    repo = get_medicine_repository()
    return SearchMedicinesUseCase(repo, external_client=OpenFdaMedicineClient())

async def get_clinical_chat_use_case() -> ConductClinicalChatUseCase:
    triage_use_case = await get_triage_use_case()
    knowledge_repo = get_knowledge_repository()
    triage_repo = get_triage_repository()
    gemini_service = get_gemini_service()
    return ConductClinicalChatUseCase(
        triage_use_case=triage_use_case,
        knowledge_repo=knowledge_repo,
        triage_repo=triage_repo,
        gemini_service=gemini_service
    )

async def get_load_latest_clinical_chat_history_use_case() -> LoadLatestClinicalChatHistoryUseCase:
    return LoadLatestClinicalChatHistoryUseCase(get_knowledge_repository())

async def get_normalize_lab_report_use_case() -> NormalizeLabReportUseCase:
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
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.infrastructure.vision.gemini_skin_classifier import GeminiSkinClassifierGateway
from app.infrastructure.vision.groq_skin_classifier import GroqSkinClassifierGateway
from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.infrastructure.vision.heatmap_generator import HeatmapGenerator

def get_skin_repository() -> SupabaseSkinRepository:
    client = get_supabase_client()
    return SupabaseSkinRepository(client)

@lru_cache()
def get_skin_classifier_gateway() -> BaseSkinClassifierGateway:
    settings = get_settings()
    if getattr(settings, "GROQ_API_KEY", ""):
        return GroqSkinClassifierGateway()
    return GeminiSkinClassifierGateway()

async def get_analyze_skin_lesion_use_case() -> AnalyzeSkinLesionUseCase:
    classifier = get_skin_classifier_gateway()
    skin_repo = get_skin_repository()
    knowledge_repo = get_knowledge_repository()
    return AnalyzeSkinLesionUseCase(
        classifier_gateway=classifier,
        skin_repository=skin_repo,
        knowledge_repository=knowledge_repo,
        embedding_generator=get_gemini_service().generate_embedding,
        image_processor=HeatmapGenerator(),
        scan_storage=get_medical_scan_storage(),
    )

from app.infrastructure.database.supabase_wound_repository import SupabaseWoundRepository
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.infrastructure.vision.gemini_wound_classifier import GeminiWoundClassifierGateway
from app.infrastructure.vision.groq_wound_classifier import GroqWoundClassifierGateway
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase

def get_wound_repository() -> SupabaseWoundRepository:
    client = get_supabase_client()
    return SupabaseWoundRepository(client)

def get_skin_scan_history_use_case() -> ListSkinScanHistoryUseCase:
    return ListSkinScanHistoryUseCase(get_skin_repository(), get_medical_scan_storage())

def get_wound_scan_history_use_case() -> ListWoundScanHistoryUseCase:
    return ListWoundScanHistoryUseCase(get_wound_repository(), get_medical_scan_storage())

@lru_cache()
def get_wound_classifier_gateway() -> BaseWoundClassifierGateway:
    settings = get_settings()
    if getattr(settings, "GROQ_API_KEY", ""):
        return GroqWoundClassifierGateway()
    return GeminiWoundClassifierGateway()

async def get_analyze_wound_use_case() -> AnalyzeWoundUseCase:
    classifier = get_wound_classifier_gateway()
    wound_repo = get_wound_repository()
    knowledge_repo = get_knowledge_repository()
    return AnalyzeWoundUseCase(
        classifier_gateway=classifier,
        wound_repository=wound_repo,
        knowledge_repository=knowledge_repo,
        embedding_generator=get_gemini_service().generate_embedding,
        image_processor=HeatmapGenerator(),
        scan_storage=get_medical_scan_storage(),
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

async def get_find_nearby_facilities_use_case() -> FindNearbyFacilitiesUseCase:
    fac_repo = get_facility_repository()
    osm_gw = get_osm_gateway()
    med_repo = get_medicine_repository()
    return FindNearbyFacilitiesUseCase(
        facility_repo=fac_repo,
        osm_gateway=osm_gw,
        medicine_repo=med_repo
    )

async def get_geocode_address_use_case() -> GeocodeAddressUseCase:
    geo_gw = get_geocoding_gateway()
    return GeocodeAddressUseCase(geocoding_gateway=geo_gw)

# --- Fitur 6: Auto-Generated Lembar RME & SOAP Permenkes No. 24/2022 ---
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase

@lru_cache()
def get_soap_repository() -> SupabaseSoapRepository:
    client = get_supabase_client()
    return SupabaseSoapRepository(client, encryptor=get_data_encryptor())

def get_soap_share_use_case():
    from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
    from app.infrastructure.database.supabase_soap_share_repository import SupabaseSoapShareRepository
    return ShareSoapRecordUseCase(
        get_soap_repository(),
        SupabaseSoapShareRepository(get_supabase_client(), encryptor=get_data_encryptor()),
        profiles=get_patient_profile_repository(),
    )

async def get_generate_soap_preview_use_case() -> GenerateSoapPreviewUseCase:
    soap_repo = get_soap_repository()
    radar_use_case = await get_find_nearby_facilities_use_case()
    return GenerateSoapPreviewUseCase(soap_repository=soap_repo, radar_use_case=radar_use_case)

def get_collect_soap_evidence_use_case():
    from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase
    return CollectSoapEvidenceUseCase(soap_repo=get_soap_repository())

def get_generate_soap_narrative_use_case():
    from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
    return GenerateSoapNarrativeUseCase(ai_service=get_gemini_service())


def get_save_to_soap_use_case():
    from app.application.use_cases.save_to_soap import SaveToSoapUseCase
    return SaveToSoapUseCase(
        soap_repo=get_soap_repository(),
        collector=get_collect_soap_evidence_use_case(),
        narrator=get_generate_soap_narrative_use_case(),
    )


async def get_render_soap_document_use_case() -> RenderSoapDocumentUseCase:
    soap_repo = get_soap_repository()
    from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
    return RenderSoapDocumentUseCase(soap_repository=soap_repo, renderer=MedicalDocumentRenderer())


# --- Fitur 7: Android Native Reminders & Adherence Sync ---
from app.infrastructure.database.supabase_reminder_repository import SupabaseReminderRepository
from app.application.use_cases.sync_patient_reminders import SyncPatientRemindersUseCase

@lru_cache()
def get_reminder_repository() -> SupabaseReminderRepository:
    client = get_supabase_client()
    return SupabaseReminderRepository(client)

async def get_sync_patient_reminders_use_case() -> SyncPatientRemindersUseCase:
    reminder_repo = get_reminder_repository()
    return SyncPatientRemindersUseCase(
        reminder_repo=reminder_repo,
        dose_repo=SupabaseDoseRepository(get_supabase_client()),
    )


# --- Fitur 8: Doctor Handshake (Zero-Login Ephemeral Handshake) & Dual-View RME ---
from app.infrastructure.database.supabase_doctor_handshake_repository import SupabaseDoctorHandshakeRepository
from app.application.use_cases.create_doctor_handshake_session import CreateDoctorHandshakeSessionUseCase
from app.application.use_cases.claim_doctor_handshake_session import ClaimDoctorHandshakeSessionUseCase
from app.application.use_cases.complete_doctor_handshake_session import CompleteDoctorHandshakeSessionUseCase
from app.application.use_cases.get_doctor_handshake_status import GetDoctorHandshakeStatusUseCase

@lru_cache()
def get_doctor_handshake_repository() -> SupabaseDoctorHandshakeRepository:
    client = get_supabase_client()
    return SupabaseDoctorHandshakeRepository(client)

async def get_create_doctor_handshake_use_case() -> CreateDoctorHandshakeSessionUseCase:
    repo = get_doctor_handshake_repository()
    settings = get_settings()
    return CreateDoctorHandshakeSessionUseCase(
        handshake_repo=repo, public_web_url=settings.PUBLIC_WEB_URL
    )

async def get_claim_doctor_handshake_use_case() -> ClaimDoctorHandshakeSessionUseCase:
    repo = get_doctor_handshake_repository()
    return ClaimDoctorHandshakeSessionUseCase(handshake_repo=repo)

async def get_complete_doctor_handshake_use_case() -> CompleteDoctorHandshakeSessionUseCase:
    repo = get_doctor_handshake_repository()
    return CompleteDoctorHandshakeSessionUseCase(handshake_repo=repo)

async def get_doctor_handshake_status_use_case() -> GetDoctorHandshakeStatusUseCase:
    repo = get_doctor_handshake_repository()
    return GetDoctorHandshakeStatusUseCase(handshake_repo=repo)


# --- Fitur: Screening Mandiri & Pemantauan Risiko Kesehatan ---
from app.infrastructure.database.supabase_screening_repository import SupabaseScreeningRepository
from app.infrastructure.database.supabase_screening_catalog_repository import SupabaseScreeningCatalogRepository
from app.application.use_cases.screening.save_screening_record import SaveScreeningRecordUseCase
from app.application.use_cases.screening.get_screening_history import GetScreeningHistoryUseCase
from app.application.use_cases.screening.delete_screening_record import DeleteScreeningRecordUseCase

@lru_cache()
def get_screening_repository() -> SupabaseScreeningRepository:
    client = get_supabase_client()
    return SupabaseScreeningRepository(client)


@lru_cache()
def get_screening_catalog_repository() -> SupabaseScreeningCatalogRepository:
    return SupabaseScreeningCatalogRepository(get_supabase_client())

async def get_save_screening_record_use_case() -> SaveScreeningRecordUseCase:
    repo = get_screening_repository()
    return SaveScreeningRecordUseCase(repository=repo)

async def get_screening_history_use_case() -> GetScreeningHistoryUseCase:
    repo = get_screening_repository()
    return GetScreeningHistoryUseCase(repository=repo)

async def get_delete_screening_record_use_case() -> DeleteScreeningRecordUseCase:
    repo = get_screening_repository()
    return DeleteScreeningRecordUseCase(repository=repo)


from app.composition.health import get_check_system_readiness_use_case
from app.application.use_cases.get_loinc_dictionary import GetLoincDictionaryUseCase
from app.infrastructure.standards.loinc_kemenkes_dictionary import LOINC_KEMENKES_MASTER

def get_loinc_dictionary_use_case() -> GetLoincDictionaryUseCase:
    return GetLoincDictionaryUseCase(entries=LOINC_KEMENKES_MASTER)


from app.infrastructure.database.supabase_telegram_profile_repository import (
    SupabaseTelegramProfileRepository,
)
from app.infrastructure.notifications.telegram_bot_client import TelegramBotClient
from app.application.use_cases.manage_telegram_notifications import (
    ManageTelegramNotificationsUseCase,
)


def get_telegram_profile_repository() -> SupabaseTelegramProfileRepository:
    return SupabaseTelegramProfileRepository(get_supabase_client())


def get_telegram_notifications_use_case() -> ManageTelegramNotificationsUseCase:
    settings = get_settings()
    bot_token = getattr(settings, "TELEGRAM_BOT_TOKEN", "")
    bot_username = getattr(settings, "TELEGRAM_BOT_USERNAME", "BantuSehatBot")
    return ManageTelegramNotificationsUseCase(
        repo=get_telegram_profile_repository(),
        bot_client=TelegramBotClient(bot_token=bot_token),
        bot_token=bot_token,
        bot_username=bot_username,
        dose_repo=SupabaseDoseRepository(get_supabase_client()),
        public_web_url=settings.PUBLIC_WEB_URL,
    )


def get_manage_emergency_sos_use_case():
    from app.application.use_cases.manage_emergency_sos import ManageEmergencySosUseCase

    settings = get_settings()
    bot_token = getattr(settings, "TELEGRAM_BOT_TOKEN", "")
    return ManageEmergencySosUseCase(
        _profile_repo=get_patient_profile_repository(),
        _telegram_client=TelegramBotClient(bot_token=bot_token),
    )


async def get_token_verifier():
    from app.infrastructure.auth.supabase_token_verifier import SupabaseTokenVerifier

    settings = get_settings()
    return SupabaseTokenVerifier(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)


async def get_patient_access():
    from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
    from app.infrastructure.database.supabase_patient_access_repository import (
        SupabasePatientAccessRepository,
    )

    return AuthorizePatientAccessUseCase(SupabasePatientAccessRepository(get_supabase_client()))




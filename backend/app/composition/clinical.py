"""Clinical composition: triage, chat, medicines, lab, measurements and medical profile."""

from functools import lru_cache

from app.application.use_cases.conduct_clinical_chat import ConductClinicalChatUseCase
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.application.use_cases.get_loinc_dictionary import GetLoincDictionaryUseCase
from app.application.use_cases.load_latest_clinical_chat_history import LoadLatestClinicalChatHistoryUseCase
from app.application.use_cases.manage_measurements import ManageMeasurementsUseCase
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase
from app.application.use_cases.soap_chat_context import ResolveSoapChatContextUseCase
from app.application.use_cases.propose_reminder_draft import ProposeReminderDraftUseCase
from app.infrastructure.ai.reminder_intent_reader import GroqReminderIntentReader
from app.application.use_cases.recommend_medicines import RecommendMedicinesUseCase
from app.application.use_cases.search_medicines import SearchMedicinesUseCase
from app.core.config import get_settings
from app.composition.core import (
    get_gemini_service,
    get_knowledge_repository,
    get_patient_profile_repository,
    get_supabase_client,
    get_telegram_profile_repository,
)
from app.infrastructure.database.supabase_lab_repository import SupabaseLabRepository
from app.infrastructure.database.supabase_measurement_repository import SupabaseMeasurementRepository
from app.infrastructure.database.supabase_medicine_repository import SupabaseMedicineRepository
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository
from app.infrastructure.ocr.document_extractor import DocumentExtractor
from app.infrastructure.standards.loinc_kemenkes_dictionary import LOINC_KEMENKES_MASTER


@lru_cache()
def get_document_extractor() -> DocumentExtractor:
    return DocumentExtractor()


def get_triage_repository() -> SupabaseTriageRepository:
    client = get_supabase_client()
    return SupabaseTriageRepository(client)


def get_medicine_repository() -> SupabaseMedicineRepository:
    client = get_supabase_client()
    return SupabaseMedicineRepository(client)


def get_lab_repository() -> SupabaseLabRepository:
    client = get_supabase_client()
    return SupabaseLabRepository(client)


def get_measurement_repository() -> SupabaseMeasurementRepository:
    return SupabaseMeasurementRepository(get_supabase_client())


def get_manage_measurements_use_case() -> ManageMeasurementsUseCase:
    return ManageMeasurementsUseCase(get_measurement_repository())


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


async def get_triage_use_case() -> EvaluateTriageUseCase:
    repo = get_triage_repository()
    return EvaluateTriageUseCase(repo)


async def get_search_medicines_use_case() -> SearchMedicinesUseCase:
    from app.core.config import get_settings
    from app.application.use_cases.browse_common_medicines import BrowseCommonMedicinesUseCase
    from app.infrastructure.external.cekbpom_medicine_client import CekBpomMedicineClient
    from app.infrastructure.external.medicine_provider_chain import FallbackMedicineProvider
    from app.infrastructure.external.openfda_medicine_client import OpenFdaMedicineClient
    repo = get_medicine_repository()
    external = OpenFdaMedicineClient()
    if get_settings().MEDICINE_LIVE_BPOM_ENABLED:
        bpom = CekBpomMedicineClient()
        external = FallbackMedicineProvider(bpom, external)
    # Katalog awal (tanpa kata kunci) adalah daftar statis; tidak tergantung BPOM live.
    browse = BrowseCommonMedicinesUseCase(external)
    return SearchMedicinesUseCase(repo, external_client=external, browse=browse)


def get_medicine_detail_use_case():
    from app.application.use_cases.get_medicine_detail import GetMedicineDetailUseCase
    from app.infrastructure.external.cekbpom_medicine_client import CekBpomMedicineClient
    from app.core.config import get_settings
    if not get_settings().MEDICINE_LIVE_BPOM_ENABLED:
        return GetMedicineDetailUseCase(_NoMedicineDetail())
    return GetMedicineDetailUseCase(CekBpomMedicineClient())


class _NoMedicineDetail:
    async def get_medicine(self, ref):
        return None


async def get_recommend_medicines_use_case() -> RecommendMedicinesUseCase:
    from app.infrastructure.ai.gemini_medicine_candidate_extractor import GeminiMedicineCandidateExtractor

    settings = get_settings()
    configured = (settings.GEMINI_MODEL or "").strip().removeprefix("models/")
    models = list(dict.fromkeys(m for m in [configured, "gemini-3.5-flash-lite", "gemini-2.5-flash", "gemini-flash-latest"] if m))
    return RecommendMedicinesUseCase(
        knowledge_repo=get_knowledge_repository(),
        ai_service=get_gemini_service(),
        extractor=GeminiMedicineCandidateExtractor(settings.GEMINI_API_KEY or "", models),
        medicine_search=await get_search_medicines_use_case(),
    )


async def get_clinical_chat_use_case() -> ConductClinicalChatUseCase:
    triage_use_case = await get_triage_use_case()
    knowledge_repo = get_knowledge_repository()
    triage_repo = get_triage_repository()
    gemini_service = get_gemini_service()
    from app.application.use_cases.result_chat_context import ResolveResultChatContextUseCase
    from app.composition.soap import (
        get_collect_soap_evidence_use_case,
        get_soap_group_chat_context_resolver,
        get_soap_repository,
    )

    return ConductClinicalChatUseCase(
        triage_use_case=triage_use_case,
        knowledge_repo=knowledge_repo,
        triage_repo=triage_repo,
        gemini_service=gemini_service,
        profile_repository=get_patient_profile_repository(),
        soap_context_resolver=ResolveSoapChatContextUseCase(soap_repo=get_soap_repository()),
        soap_group_context_resolver=get_soap_group_chat_context_resolver(),
        result_context_resolver=ResolveResultChatContextUseCase(get_collect_soap_evidence_use_case()),
        reminder_drafts=(
            ProposeReminderDraftUseCase(
                await get_search_medicines_use_case(),
                GroqReminderIntentReader(),
            )
            if get_settings().REMINDER_DRAFTS_ENABLED
            else None
        ),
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


def get_loinc_dictionary_use_case() -> GetLoincDictionaryUseCase:
    return GetLoincDictionaryUseCase(entries=LOINC_KEMENKES_MASTER)


def get_personal_data_loader():
    """Pembaca data pribadi untuk chat (profil, pengingat, SOAP, hasil); hanya dipakai bila pesan memintanya."""
    from app.application.use_cases.personal_data_context import LoadPersonalDataContextUseCase
    from app.composition.notifications import get_reminder_repository
    from app.composition.soap import get_soap_repository

    return LoadPersonalDataContextUseCase(get_soap_repository(), get_reminder_repository())

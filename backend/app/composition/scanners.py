"""Scanner composition: SkinScan and WoundScan analysis and history."""

from functools import lru_cache

from app.application.use_cases.analyze_skin_lesion import AnalyzeSkinLesionUseCase
from app.application.use_cases.analyze_wound import AnalyzeWoundUseCase
from app.application.use_cases.list_scan_history import (
    ListSkinScanHistoryUseCase,
    ListWoundScanHistoryUseCase,
)
from app.composition.core import (
    get_gemini_service,
    get_knowledge_repository,
    get_medical_scan_storage,
    get_patient_profile_repository,
    get_supabase_client,
)
from app.core.config import get_settings
from app.infrastructure.ai.ai_keys import provider_possible
from app.domain.repositories.base_skin_classifier_gateway import BaseSkinClassifierGateway
from app.domain.repositories.base_wound_classifier_gateway import BaseWoundClassifierGateway
from app.infrastructure.database.supabase_skin_repository import SupabaseSkinRepository
from app.infrastructure.database.supabase_wound_repository import SupabaseWoundRepository
from app.infrastructure.vision.gemini_skin_classifier import GeminiSkinClassifierGateway
from app.infrastructure.vision.gemini_wound_classifier import GeminiWoundClassifierGateway
from app.infrastructure.vision.groq_skin_classifier import GroqSkinClassifierGateway
from app.infrastructure.vision.groq_wound_classifier import GroqWoundClassifierGateway
from app.infrastructure.vision.heatmap_generator import HeatmapGenerator


def get_skin_repository() -> SupabaseSkinRepository:
    client = get_supabase_client()
    return SupabaseSkinRepository(client)


@lru_cache()
def get_skin_classifier_gateway() -> BaseSkinClassifierGateway:
    settings = get_settings()
    if provider_possible("groq", getattr(settings, "GROQ_API_KEY", "")):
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
        profile_repository=get_patient_profile_repository(),
    )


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
    if provider_possible("groq", getattr(settings, "GROQ_API_KEY", "")):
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
        profile_repository=get_patient_profile_repository(),
    )

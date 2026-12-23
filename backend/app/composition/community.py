"""Community composition: the community store singleton and consultation video."""

from functools import lru_cache

from app.application.ports.community_store import CommunityStore
from app.application.services.community_service import CommunityService
from app.application.services.consultation_video_service import ConsultationVideoService
from app.composition.core import get_supabase_client
from app.core.config import get_settings
from app.infrastructure.database.supabase_community_store import SupabaseCommunityStore
from app.infrastructure.video.daily_client import DailyClient


@lru_cache()
def get_community_store() -> CommunityStore:
    return SupabaseCommunityStore(get_supabase_client())


def get_consultation_video_service() -> ConsultationVideoService:
    return ConsultationVideoService(
        CommunityService(get_community_store()),
        DailyClient(get_settings().DAILY_API_KEY),
    )


def get_session_bootstrap_use_case():
    """Gerbang aplikasi dalam satu request: peran, persetujuan, onboarding (dibaca paralel)."""
    from app.application.use_cases.get_session_bootstrap import GetSessionBootstrapUseCase
    from app.composition.clinical import get_manage_medical_profile_use_case
    from app.composition.core import get_patient_consent_use_case

    return GetSessionBootstrapUseCase(
        CommunityService(get_community_store()),
        get_patient_consent_use_case(),
        get_manage_medical_profile_use_case(),
    )

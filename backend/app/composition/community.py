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

"""Community use cases. Keep identity and authorization outside HTTP handlers."""

from __future__ import annotations

from app.application.ports.community_store import CommunityStore
from app.application.services.community.comments_mixin import CommunityCommentsMixin
from app.application.services.community.constants import (  # noqa: F401
    ALLOWED_MEDIA_MIME,
    COMMUNITY_RATE_LIMIT_ACTIONS,
    DELETED_COMMENT_PLACEHOLDER,
    MAX_COMMENT_DEPTH,
    MAX_IMAGE_BYTES,
    MAX_POST_MEDIA_ITEMS,
    MAX_POST_VIDEO_ITEMS,
    MAX_VIDEO_BYTES,
    VALID_COMMENT_SORTS,
    VALID_FEED_SORTS,
    CommunityError,
)
from app.application.services.community.consultations_mixin import CommunityConsultationsMixin
from app.application.services.community.consultation_notes import ConsultationNotesMixin
from app.application.services.community.core_mixin import CommunityCoreMixin
from app.application.services.community.members_search_mixin import CommunityMembersSearchMixin
from app.application.services.community.moderation_mixin import CommunityModerationMixin
from app.application.services.community.posts_mixin import CommunityPostsMixin


class CommunityService(
    CommunityCoreMixin,
    CommunityPostsMixin,
    CommunityCommentsMixin,
    CommunityModerationMixin,
    CommunityConsultationsMixin,
    ConsultationNotesMixin,
    CommunityMembersSearchMixin,
):
    def __init__(self, db: CommunityStore):
        self.db = db

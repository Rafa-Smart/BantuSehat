"""Community use cases. Keep identity and authorization outside HTTP handlers."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from app.application.ports.community_store import CommunityStore


COMMUNITY_RATE_LIMIT_ACTIONS = frozenset({
    "post",
    "comment",
    "report",
    "like",
    "book",
    "slot",
    "save",
    "comment_like",
    "comment_edit",
    "dm_start",
    "dm_send",
})

VALID_FEED_SORTS = frozenset({"new", "hot", "top"})
VALID_COMMENT_SORTS = frozenset({"best", "new"})
MAX_COMMENT_DEPTH = 3
DELETED_COMMENT_PLACEHOLDER = "[Komentar dihapus]"
MAX_POST_MEDIA_ITEMS = 5
MAX_POST_VIDEO_ITEMS = 1
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_VIDEO_BYTES = 25 * 1024 * 1024
ALLOWED_MEDIA_MIME = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "video/quicktime": "mov",
}


class CommunityError(Exception):
    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.status_code = status_code


SLOT_DURATIONS = (15, 20, 30, 45)
SLOT_KINDS = ("video", "in_person")
MAX_SLOTS_PER_REQUEST = 60


def validate_slot_options(duration_minutes: int, kind: str, location: str) -> None:
    if duration_minutes not in SLOT_DURATIONS:
        raise CommunityError("Durasi jadwal harus 15, 20, 30, atau 45 menit.")
    if kind not in SLOT_KINDS:
        raise CommunityError("Jenis jadwal harus video atau tatap muka.")
    if kind == "in_person" and len(location.strip()) < 3:
        raise CommunityError("Janji tatap muka wajib mencantumkan lokasi.")
    if len(location.strip()) > 160:
        raise CommunityError("Lokasi maksimal 160 karakter.")

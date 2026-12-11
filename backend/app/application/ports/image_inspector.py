from typing import Protocol


class InvalidImageError(Exception):
    """Raised when uploaded bytes are not an acceptable image."""

    def __init__(self, status_code: int, detail: str) -> None:
        super().__init__(detail)
        self.status_code = status_code
        self.detail = detail


class ImageInspector(Protocol):
    def verify_signature(self, data: bytes, extension: str) -> None:
        """Raise InvalidImageError unless data is a safe image matching extension."""

    def sanitize_community_photo(self, raw: bytes) -> bytes:
        """Return a re-encoded JPEG; raise CommunityError for unacceptable photos."""

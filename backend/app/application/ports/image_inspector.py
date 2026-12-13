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
        """Return raw re-encoded as a JPEG.

        Unlike verify_signature, this does not raise InvalidImageError: an
        unreadable, unsupported or oversized photo raises ``CommunityError``
        (defined in ``app.application.services.community.constants``) carrying a
        415 or 413 status code.
        """

from abc import ABC, abstractmethod
from typing import Optional, Tuple


class BaseMedicalScanStorage(ABC):
    """Port for private storage of sanitized patient scan artifacts."""

    @abstractmethod
    async def store_scan(
        self,
        *,
        user_id: str,
        scan_id: str,
        scan_kind: str,
        original_image: bytes,
        focus_overlay: Optional[bytes] = None,
    ) -> Tuple[str, Optional[str]]:
        """Return real object paths for the original and optional focus overlay."""
        raise NotImplementedError

    @abstractmethod
    async def delete_objects(self, paths: Tuple[str, ...]) -> None:
        """Remove objects created by a failed metadata persistence operation."""
        raise NotImplementedError

    @abstractmethod
    async def create_download_url(
        self, *, user_id: str, path: str, expires_seconds: int = 300
    ) -> str:
        """Return a short-lived URL only when the object belongs to ``user_id``."""
        raise NotImplementedError

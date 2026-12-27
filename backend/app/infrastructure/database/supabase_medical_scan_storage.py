import logging
from typing import Optional, Tuple
from uuid import UUID

from app.core.errors import ThirdPartyServiceError
from app.domain.repositories.base_medical_scan_storage import BaseMedicalScanStorage
from app.infrastructure.database.supabase_client import SupabaseClient

logger = logging.getLogger(__name__)


class SupabaseMedicalScanStorage(BaseMedicalScanStorage):
    """Private Supabase Storage adapter for sanitized DermaScan/WoundScan files."""

    BUCKET = "medical-scans"

    def __init__(self, client: SupabaseClient):
        self._client = client

    async def store_scan(
        self,
        *,
        user_id: str,
        scan_id: str,
        scan_kind: str,
        original_image: bytes,
        focus_overlay: Optional[bytes] = None,
    ) -> Tuple[str, Optional[str]]:
        if scan_kind not in {"derma", "wound", "lab"}:
            raise ValueError("Jenis pemindaian medis tidak dikenal.")
        try:
            owner_id = str(UUID(user_id))
            artifact_id = str(UUID(scan_id))
        except (TypeError, ValueError, AttributeError) as exc:
            raise ValueError("Identitas pemilik atau pemindaian tidak valid.") from exc
        if not original_image:
            raise ValueError("Foto hasil sanitasi tidak boleh kosong.")
        prefix = f"{owner_id}/{scan_kind}/{artifact_id}"
        original_path = f"{prefix}/original.jpg"
        overlay_path = f"{prefix}/focus-overlay.png" if focus_overlay else None
        uploaded = []
        try:
            await self._client.upload_storage_object(
                self.BUCKET, original_path, original_image, "image/jpeg"
            )
            uploaded.append(original_path)
            if focus_overlay and overlay_path:
                await self._client.upload_storage_object(
                    self.BUCKET, overlay_path, focus_overlay, "image/png"
                )
                uploaded.append(overlay_path)
        except Exception as exc:
            if uploaded:
                try:
                    await self._client.delete_storage_objects(self.BUCKET, uploaded)
                except Exception as cleanup_error:
                    logger.error(
                        "Gagal membersihkan upload medis parsial dari private storage (%s).",
                        type(cleanup_error).__name__,
                    )
            if isinstance(exc, ThirdPartyServiceError):
                raise
            raise ThirdPartyServiceError("Foto medis gagal disimpan secara privat.") from exc
        return original_path, overlay_path

    async def delete_objects(self, paths: Tuple[str, ...]) -> None:
        if not isinstance(paths, tuple) or any(not self._is_scan_artifact_path(path) for path in paths):
            raise ValueError("Path penghapusan harus berupa artefak scan medis yang valid.")
        await self._client.delete_storage_objects(self.BUCKET, list(paths))

    async def create_download_url(
        self, *, user_id: str, path: str, expires_seconds: int = 300
    ) -> str:
        try:
            owner_id = str(UUID(user_id))
        except (TypeError, ValueError, AttributeError) as exc:
            raise ValueError("Identitas pemilik storage tidak valid.") from exc
        if not self._is_scan_artifact_path(path) or path.split("/", 1)[0] != owner_id:
            raise ValueError("Foto scan bukan milik pengguna yang sedang masuk.")
        return await self._client.create_signed_download_url(
            self.BUCKET, path, expires_in=expires_seconds
        )

    @staticmethod
    def _is_scan_artifact_path(path: str) -> bool:
        if not isinstance(path, str):
            return False
        parts = path.split("/")
        if len(parts) != 4 or parts[1] not in {"derma", "wound", "lab"}:
            return False
        try:
            owner_id, scan_id = str(UUID(parts[0])), str(UUID(parts[2]))
        except (TypeError, ValueError, AttributeError):
            return False
        return (
            owner_id == parts[0]
            and scan_id == parts[2]
            and parts[3] in {"original.jpg", "focus-overlay.png"}
        )

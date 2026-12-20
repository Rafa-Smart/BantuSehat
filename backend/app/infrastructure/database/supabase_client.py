import httpx
from typing import Any, Dict, List, Optional
from urllib.parse import quote
from uuid import UUID
from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.core.supabase_credentials import is_service_key

_STORAGE_LIST_PAGE_SIZE = 1000
_STORAGE_LIST_MAX_OBJECTS = 200_000


def _collect_storage_rows(rows: Any, prefix: str, pending: List[str], objects: List[str]) -> None:
    if not isinstance(rows, list):
        raise ThirdPartyServiceError("Respons daftar Storage tidak valid.")
    for row in rows:
        if not isinstance(row, dict):
            raise ThirdPartyServiceError("Respons daftar Storage tidak valid.")
        name = row.get("name")
        if (not isinstance(name, str) or not name or name in {".", ".."}
                or "/" in name or "\\" in name):
            raise ThirdPartyServiceError("Nama objek Storage pasien tidak valid.")
        path = f"{prefix}/{name}"
        if row.get("id") is None:
            pending.append(path)
        elif isinstance(row.get("id"), str) and row["id"]:
            objects.append(path)
            if len(objects) > _STORAGE_LIST_MAX_OBJECTS:
                raise ThirdPartyServiceError(
                    "Jumlah berkas akun melampaui batas pembersihan otomatis."
                )
        else:
            raise ThirdPartyServiceError("Jenis entri Storage pasien tidak dikenal.")


class SupabaseClient:
    """Async client untuk berinteraksi dengan Supabase PostgREST & RPC."""
    def __init__(self):
        settings = get_settings()
        self.base_url = settings.SUPABASE_URL.rstrip("/")
        # URL yang dikirim ke klien harus bisa dibuka dari browser/HP.
        self.public_url = (getattr(settings, "SUPABASE_PUBLIC_URL", "") or self.base_url).rstrip("/")
        self.service_key = settings.SUPABASE_SERVICE_ROLE_KEY
        self.is_configured = bool(self.base_url and is_service_key(self.service_key))
        self.headers = {
            "apikey": self.service_key,
            "Content-Type": "application/json",
            "Prefer": "return=representation"
        }
        if not self.service_key.startswith("sb_secret_"):
            self.headers["Authorization"] = f"Bearer {self.service_key}"

    async def get(self, table: str, params: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        if not self.is_configured:
            return []
        url = f"{self.base_url}/rest/v1/{table}"
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url, headers=self.headers, params=params)
            resp.raise_for_status()
            return resp.json()

    async def post(self, table: str, data: Dict[str, Any] | List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        if not self.is_configured:
            return []
        url = f"{self.base_url}/rest/v1/{table}"
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(url, headers=self.headers, json=data)
            resp.raise_for_status()
            return resp.json()

    async def upsert(self, table: str, data: Dict[str, Any]) -> List[Dict[str, Any]]:
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan database belum dikonfigurasi.")
        url = f"{self.base_url}/rest/v1/{table}"
        headers = {**self.headers, "Prefer": "resolution=merge-duplicates,return=representation"}
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(url, headers=headers, json=data)
            resp.raise_for_status()
            return resp.json()

    async def patch(
        self, table: str, params: Dict[str, Any], data: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        if not self.is_configured:
            return []
        url = f"{self.base_url}/rest/v1/{table}"
        headers = {**self.headers, "Prefer": "return=representation"}
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.patch(url, headers=headers, params=params, json=data)
            resp.raise_for_status()
            return resp.json()

    async def delete(
        self, table: str, params: Dict[str, Any]
    ) -> List[Dict[str, Any]]:
        if not self.is_configured:
            return []
        url = f"{self.base_url}/rest/v1/{table}"
        headers = {**self.headers, "Prefer": "return=representation"}
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.delete(url, headers=headers, params=params)
            resp.raise_for_status()
            return resp.json()

    async def rpc(self, function_name: str, payload: Dict[str, Any]) -> Any:
        if not self.is_configured:
            return []
        url = f"{self.base_url}/rest/v1/rpc/{function_name}"
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.post(url, headers=self.headers, json=payload)
            resp.raise_for_status()
            return resp.json()

    async def upload_storage_object(
        self, bucket: str, path: str, content: bytes, content_type: str
    ) -> None:
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan foto medis belum dikonfigurasi.")
        if not content or content_type not in {"image/jpeg", "image/png"}:
            raise ValueError("Objek foto medis atau tipe kontennya tidak valid.")
        encoded_bucket = quote(bucket, safe="")
        encoded_path = quote(path, safe="/")
        url = f"{self.base_url}/storage/v1/object/{encoded_bucket}/{encoded_path}"
        headers = {
            "apikey": self.service_key,
            "Content-Type": content_type,
            "x-upsert": "false",
        }
        if not self.service_key.startswith("sb_secret_"):
            headers["Authorization"] = f"Bearer {self.service_key}"
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(url, headers=headers, content=content)
                response.raise_for_status()
        except Exception as exc:
            raise ThirdPartyServiceError("Foto medis gagal disimpan secara privat.") from exc

    async def delete_storage_objects(self, bucket: str, paths: List[str]) -> None:
        if not paths:
            return
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan foto medis belum dikonfigurasi.")
        url = f"{self.base_url}/storage/v1/object/{quote(bucket, safe='')}"
        headers = {
            "apikey": self.service_key,
            "Content-Type": "application/json",
        }
        if not self.service_key.startswith("sb_secret_"):
            headers["Authorization"] = f"Bearer {self.service_key}"
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.request(
                    "DELETE", url, headers=headers, json={"prefixes": paths}
                )
                response.raise_for_status()
        except Exception as exc:
            raise ThirdPartyServiceError("Berkas sementara gagal dibersihkan dari storage.") from exc

    async def download_storage_object(self, bucket: str, path: str) -> bytes:
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan berkas belum dikonfigurasi.")
        url = f"{self.base_url}/storage/v1/object/{quote(bucket, safe='')}/{quote(path, safe='/')}"
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(url, headers=self.headers)
            response.raise_for_status()
            return response.content

    async def create_signed_upload_url(self, bucket: str, path: str) -> dict[str, str]:
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan berkas belum dikonfigurasi.")
        encoded_bucket = quote(bucket, safe="")
        encoded_path = quote(path, safe="/")
        url = f"{self.base_url}/storage/v1/object/upload/sign/{encoded_bucket}/{encoded_path}"
        headers = {**self.headers, "Content-Type": "application/json"}
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(url, headers=headers, json={})
            response.raise_for_status()
            payload = response.json()
        raw_url = str(payload.get("url") or "")
        if raw_url.startswith("/"):
            signed_url = f"{self.public_url}/storage/v1{raw_url}"
        elif raw_url.startswith(self.base_url + "/"):
            signed_url = self.public_url + raw_url[len(self.base_url):]
        elif raw_url.startswith("http"):
            signed_url = raw_url
        else:
            signed_url = f"{self.public_url}/storage/v1/object/upload/sign/{encoded_bucket}/{encoded_path}?token={payload.get('token', '')}"
        return {
            "signed_url": signed_url,
            "token": str(payload.get("token") or ""),
            "path": path,
        }

    async def create_signed_download_url(
        self, bucket: str, path: str, expires_in: int = 300
    ) -> str:
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan berkas belum dikonfigurasi.")
        if not isinstance(expires_in, int) or not 60 <= expires_in <= 3600:
            raise ValueError("Masa berlaku URL unduhan tidak valid.")
        encoded_bucket = quote(bucket, safe="")
        encoded_path = quote(path, safe="/")
        url = f"{self.base_url}/storage/v1/object/sign/{encoded_bucket}/{encoded_path}"
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(
                    url,
                    headers={**self.headers, "Content-Type": "application/json"},
                    json={"expiresIn": expires_in},
                )
                response.raise_for_status()
                payload = response.json()
        except Exception as exc:
            raise ThirdPartyServiceError("Tautan foto medis gagal dibuat.") from exc
        raw_url = payload.get("signedURL") or payload.get("signedUrl")
        if not isinstance(raw_url, str) or not raw_url:
            raise ThirdPartyServiceError("Respons tautan foto medis tidak valid.")
        if raw_url.startswith("http://") or raw_url.startswith("https://"):
            return raw_url
        if not raw_url.startswith("/"):
            raw_url = f"/{raw_url}"
        return f"{self.base_url}/storage/v1{raw_url}"

    async def storage_object_exists(self, bucket: str, path: str) -> bool:
        if not self.is_configured:
            return False
        url = f"{self.base_url}/storage/v1/object/{quote(bucket, safe='')}/{quote(path, safe='/')}"
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.head(url, headers=self.headers)
            return response.status_code == 200

    async def list_owned_storage_objects(self, bucket: str, owner_id: str) -> List[str]:
        """Recursively list object paths below a UUID-owned storage prefix."""
        if not self.is_configured:
            raise ThirdPartyServiceError("Penyimpanan foto medis belum dikonfigurasi.")
        try:
            owner_prefix = str(UUID(owner_id))
        except (TypeError, ValueError, AttributeError) as exc:
            raise ValueError("Identitas pemilik storage tidak valid.") from exc

        endpoint = f"{self.base_url}/storage/v1/object/list/{quote(bucket, safe='')}"
        objects: List[str] = []
        pending = [owner_prefix]
        seen_folders = set()
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                while pending:
                    prefix = pending.pop()
                    if prefix in seen_folders:
                        raise ThirdPartyServiceError("Struktur folder Storage pasien tidak valid.")
                    seen_folders.add(prefix)
                    await self._list_storage_folder(client, endpoint, prefix, pending, objects)
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            raise ThirdPartyServiceError("Daftar berkas medis pasien gagal dibaca.") from exc
        return objects

    async def _list_storage_folder(
        self, client: Any, endpoint: str, prefix: str, pending: List[str], objects: List[str],
    ) -> None:
        """Page through one folder, queueing sub-folders and collecting object paths."""
        offset = 0
        while True:
            response = await client.post(
                endpoint,
                headers=self.headers,
                json={
                    "prefix": f"{prefix}/",
                    "limit": _STORAGE_LIST_PAGE_SIZE,
                    "offset": offset,
                    "sortBy": {"column": "name", "order": "asc"},
                },
            )
            response.raise_for_status()
            rows = response.json()
            _collect_storage_rows(rows, prefix, pending, objects)
            if len(rows) < _STORAGE_LIST_PAGE_SIZE:
                break
            offset += _STORAGE_LIST_PAGE_SIZE

    async def delete_auth_user(self, user_id: str) -> None:
        if not self.is_configured:
            raise ThirdPartyServiceError("Penghapusan akun belum dikonfigurasi.")
        try:
            owner_id = str(UUID(user_id))
        except (TypeError, ValueError, AttributeError) as exc:
            raise ValueError("Identitas akun pasien tidak valid.") from exc
        endpoint = f"{self.base_url}/auth/v1/admin/users/{quote(owner_id, safe='')}"
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.delete(endpoint, headers=self.headers)
                response.raise_for_status()
        except Exception as exc:
            raise ThirdPartyServiceError("Akun pasien belum dapat dihapus dari Auth.") from exc

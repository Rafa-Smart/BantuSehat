"""Community store adapter: wraps SupabaseClient and translates HTTP errors."""

from typing import Any

import httpx

from app.application.ports.community_store import StoreRequestError
from app.infrastructure.database.supabase_client import SupabaseClient


def _store_error(exc: httpx.HTTPStatusError) -> StoreRequestError:
    try:
        code = exc.response.json().get("code")
    except (ValueError, AttributeError):
        code = None
    return StoreRequestError(str(exc), exc.response.status_code, code)


class SupabaseCommunityStore:
    def __init__(self, client: SupabaseClient):
        self._client = client
        self.is_configured = client.is_configured
        self.base_url = client.base_url

    async def get(self, table: str, params: dict[str, Any] | None = None) -> list[dict]:
        try:
            return await self._client.get(table, params)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def post(self, table: str, data: dict[str, Any] | list[dict[str, Any]]) -> list[dict]:
        try:
            return await self._client.post(table, data)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def upsert(self, table: str, data: dict[str, Any]) -> list[dict]:
        try:
            return await self._client.upsert(table, data)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def patch(self, table: str, params: dict[str, Any], data: dict[str, Any]) -> list[dict]:
        try:
            return await self._client.patch(table, params, data)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def delete(self, table: str, params: dict[str, Any]) -> list[dict]:
        try:
            return await self._client.delete(table, params)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def rpc(self, function_name: str, payload: dict[str, Any]) -> Any:
        try:
            return await self._client.rpc(function_name, payload)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def upload_storage_object(self, bucket: str, path: str, content: bytes, content_type: str) -> None:
        try:
            return await self._client.upload_storage_object(bucket, path, content, content_type)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def delete_storage_objects(self, bucket: str, paths: list[str]) -> None:
        try:
            return await self._client.delete_storage_objects(bucket, paths)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def download_storage_object(self, bucket: str, path: str) -> bytes:
        try:
            return await self._client.download_storage_object(bucket, path)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def create_signed_upload_url(self, bucket: str, path: str) -> dict[str, str]:
        try:
            return await self._client.create_signed_upload_url(bucket, path)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

    async def storage_object_exists(self, bucket: str, path: str) -> bool:
        try:
            return await self._client.storage_object_exists(bucket, path)
        except httpx.HTTPStatusError as exc:
            raise _store_error(exc) from exc

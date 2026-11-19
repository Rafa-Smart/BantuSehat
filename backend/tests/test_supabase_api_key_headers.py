import unittest
from types import SimpleNamespace
from unittest.mock import patch
import os
import base64

from app.core.config import Settings
from app.infrastructure.database.supabase_client import SupabaseClient
from app.core.supabase_credentials import is_service_key


class _FakeResponse:
    def raise_for_status(self):
        return None


class _FakeAsyncClient:
    captured_headers = []

    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return None

    async def post(self, url, **kwargs):
        self.captured_headers.append(kwargs["headers"])
        return _FakeResponse()

    async def request(self, method, url, **kwargs):
        self.captured_headers.append(kwargs["headers"])
        return _FakeResponse()


class SupabaseApiKeyHeaderTests(unittest.IsolatedAsyncioTestCase):
    @staticmethod
    def _legacy_service_role_key():
        payload = base64.urlsafe_b64encode(b'{"role":"service_role"}').decode().rstrip("=")
        return f"eyJhbGciOiJub25lIn0.{payload}.signature"

    def test_service_key_format_accepts_secret_and_legacy_service_role(self):
        self.assertTrue(is_service_key("sb_secret_test-secret"))
        self.assertTrue(is_service_key(self._legacy_service_role_key()))
        self.assertFalse(is_service_key("sb_publishable_public"))
        self.assertFalse(is_service_key("configured-secret"))
        self.assertFalse(is_service_key("eyJhbGciOiJub25lIn0.eyJyb2xlIjoiYW5vbiJ9.signature"))

    def test_supabase_client_fails_closed_when_given_publishable_key_as_secret(self):
        settings = SimpleNamespace(
            SUPABASE_URL="https://project.supabase.co",
            SUPABASE_SERVICE_ROLE_KEY="sb_publishable_public",
        )
        with patch("app.infrastructure.database.supabase_client.get_settings", return_value=settings):
            client = SupabaseClient()
        self.assertFalse(client.is_configured)

    def test_new_key_environment_names_map_to_legacy_settings_fields(self):
        values = {
            "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_test-public",
            "SUPABASE_SECRET_KEY": "sb_secret_test-secret",
        }
        with patch.dict(os.environ, values, clear=True):
            settings = Settings(_env_file=None)
        self.assertEqual(settings.SUPABASE_ANON_KEY, values["SUPABASE_PUBLISHABLE_KEY"])
        self.assertEqual(settings.SUPABASE_SERVICE_ROLE_KEY, values["SUPABASE_SECRET_KEY"])

    async def _exercise_key(self, key, *, expect_bearer):
        settings = SimpleNamespace(SUPABASE_URL="https://project.supabase.co", SUPABASE_SERVICE_ROLE_KEY=key)
        _FakeAsyncClient.captured_headers = []
        with patch("app.infrastructure.database.supabase_client.get_settings", return_value=settings), patch(
            "app.infrastructure.database.supabase_client.httpx.AsyncClient", _FakeAsyncClient
        ):
            client = SupabaseClient()
            await client.upload_storage_object("medical-scans", "user/scan.png", b"png", "image/png")
            await client.delete_storage_objects("medical-scans", ["user/scan.png"])

        headers = [client.headers, *_FakeAsyncClient.captured_headers]
        for request_headers in headers:
            self.assertEqual(request_headers["apikey"], key)
            if expect_bearer:
                self.assertEqual(request_headers["Authorization"], f"Bearer {key}")
            else:
                self.assertNotIn("Authorization", request_headers)

    async def test_new_secret_key_is_sent_as_apikey_without_invalid_bearer_jwt(self):
        await self._exercise_key("sb_secret_test-secret", expect_bearer=False)

    async def test_legacy_service_role_jwt_keeps_bearer_header_compatibility(self):
        await self._exercise_key(self._legacy_service_role_key(), expect_bearer=True)


if __name__ == "__main__":
    unittest.main()

import sys
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

import httpx

ROOT = __import__("pathlib").Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.interoperability.satusehat_client import SatusehatClient


def response(payload, status=200):
    request = httpx.Request("POST", "https://example.test")
    return httpx.Response(status, json=payload, request=request)


class SatusehatClientTests(unittest.IsolatedAsyncioTestCase):
    def settings(self, **overrides):
        values = dict(SATUSEHAT_ENABLED=True, SATUSEHAT_ENVIRONMENT="sandbox", SATUSEHAT_CLIENT_ID="client", SATUSEHAT_CLIENT_SECRET="secret-value", SATUSEHAT_ORGANIZATION_ID="org")
        values.update(overrides)
        return SimpleNamespace(**values)

    async def test_disabled_by_default(self):
        with patch("app.infrastructure.interoperability.satusehat_client.get_settings", return_value=self.settings(SATUSEHAT_ENABLED=False)):
            with self.assertRaises(ThirdPartyServiceError):
                SatusehatClient(httpx.AsyncClient())

    async def test_token_cached_and_fhir_payload_validated(self):
        client = httpx.AsyncClient()
        token = response({"access_token": "token", "expires_in": 3600})
        created = httpx.Response(201, json={"resourceType": "Patient", "id": "p1"}, request=httpx.Request("POST", "https://example.test"))
        with patch("app.infrastructure.interoperability.satusehat_client.get_settings", return_value=self.settings()):
            adapter = SatusehatClient(client)
        client.post = AsyncMock(return_value=token)
        client.request = AsyncMock(return_value=created)
        result = await adapter.request_resource("POST", "Patient", payload={"resourceType": "Patient"})
        self.assertEqual(result["id"], "p1")
        self.assertEqual(client.post.await_count, 1)
        self.assertEqual(client.request.await_args.kwargs["headers"]["Authorization"], "Bearer token")
        with self.assertRaises(ValueError):
            await adapter.request_resource("POST", "Patient", payload={"resourceType": "Observation"})
        await client.aclose()

    async def test_auth_error_does_not_expose_secret(self):
        client = httpx.AsyncClient()
        with patch("app.infrastructure.interoperability.satusehat_client.get_settings", return_value=self.settings()):
            adapter = SatusehatClient(client)
        client.post = AsyncMock(side_effect=RuntimeError("secret-value leaked"))
        with self.assertRaises(ThirdPartyServiceError) as raised:
            await adapter.request_resource("GET", "Patient", resource_id="p1")
        self.assertNotIn("secret-value", str(raised.exception))
        await client.aclose()


if __name__ == "__main__":
    unittest.main()

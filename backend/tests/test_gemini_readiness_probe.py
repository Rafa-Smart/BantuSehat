import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.application.use_cases.check_system_readiness import _is_gemini_runtime_ready


class _Response:
    def __init__(self, payload, status_code=200):
        self.payload = payload
        self.status_code = status_code

    def raise_for_status(self):
        if self.status_code >= 400:
            raise RuntimeError("provider rejected request")

    def json(self):
        return self.payload


class _Client:
    response = None
    requests = []

    def __init__(self, **kwargs):
        self.timeout = kwargs.get("timeout")

    async def __aenter__(self):
        return self

    async def __aexit__(self, *_args):
        return None

    async def get(self, url, *, params, headers):
        self.requests.append((url, params, headers, self.timeout))
        return self.response


class GeminiReadinessProbeTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        _Client.requests = []

    async def test_validates_key_using_header_without_exposing_it_in_url(self):
        _Client.response = _Response({"models": [
            {"name": "models/gemini-2.5-flash", "supportedGenerationMethods": ["generateContent"]},
            {"name": "models/gemini-embedding-001", "supportedGenerationMethods": ["embedContent"]},
        ]})
        with patch(
            "app.application.use_cases.check_system_readiness.httpx.AsyncClient",
            _Client,
        ):
            self.assertTrue(await _is_gemini_runtime_ready("private-gemini-key"))

        url, params, headers, timeout = _Client.requests[0]
        self.assertEqual(url, "https://generativelanguage.googleapis.com/v1beta/models")
        self.assertEqual(params, {"pageSize": "1000"})
        self.assertEqual(headers["x-goog-api-key"], "private-gemini-key")
        self.assertNotIn("private-gemini-key", url)
        self.assertEqual(timeout, 5.0)

    async def test_rejects_invalid_key_or_malformed_model_list(self):
        _Client.response = _Response({"models": []}, status_code=403)
        with patch(
            "app.application.use_cases.check_system_readiness.httpx.AsyncClient",
            _Client,
        ):
            self.assertFalse(await _is_gemini_runtime_ready("configured-key"))
            self.assertFalse(await _is_gemini_runtime_ready("replace-me"))

        self.assertEqual(len(_Client.requests), 1)


if __name__ == "__main__":
    unittest.main()

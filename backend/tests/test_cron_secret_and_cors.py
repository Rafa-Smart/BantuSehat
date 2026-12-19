import unittest

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import app
from app.presentation.cron_auth import require_cron_secret


class RequireCronSecretTests(unittest.TestCase):
    def test_accepts_matching_secret_with_surrounding_whitespace(self):
        require_cron_secret("  s3cret-value ", "s3cret-value")

    def test_rejects_when_expected_secret_is_not_configured(self):
        with self.assertRaises(HTTPException) as ctx:
            require_cron_secret("anything", "")
        self.assertEqual(ctx.exception.status_code, 403)

    def test_rejects_missing_or_blank_provided_secret(self):
        for provided in (None, "", "   "):
            with self.subTest(provided=provided):
                with self.assertRaises(HTTPException):
                    require_cron_secret(provided, "s3cret-value")

    def test_rejects_wrong_secret(self):
        with self.assertRaises(HTTPException):
            require_cron_secret("guess", "s3cret-value")


class CorsPolicyTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)
        self.origin = "http://localhost:3000"

    def _preflight(self, method: str, headers: str):
        return self.client.options(
            "/api/v1/health",
            headers={
                "Origin": self.origin,
                "Access-Control-Request-Method": method,
                "Access-Control-Request-Headers": headers,
            },
        )

    def test_common_methods_and_headers_are_still_allowed(self):
        response = self._preflight("POST", "authorization,content-type")
        self.assertEqual(response.headers.get("access-control-allow-origin"), self.origin)
        self.assertIn("POST", response.headers.get("access-control-allow-methods", ""))

    def test_trace_method_is_not_allowed(self):
        response = self._preflight("TRACE", "content-type")
        self.assertNotIn("TRACE", response.headers.get("access-control-allow-methods", ""))

    def test_unlisted_custom_header_is_not_allowed(self):
        response = self._preflight("GET", "x-internal-debug")
        self.assertNotIn("x-internal-debug", response.headers.get("access-control-allow-headers", "").lower())


if __name__ == "__main__":
    unittest.main()

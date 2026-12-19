import os
import subprocess
import sys
import unittest
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.presentation.api.v1.routers.health_router import public_readiness_view
from app.presentation.cron_auth import cron_secret_matches
from app.presentation.request_body_limit import RequestBodyLimitMiddleware

BACKEND_ROOT = Path(__file__).resolve().parents[1]


def _echo_app(middleware_kwargs):
    app = FastAPI()

    @app.post("/api/v1/ping")
    async def ping(payload: dict):
        return {"ok": True}

    @app.post("/api/v1/lab/upload-doc")
    async def upload():
        return {"ok": True}

    app.add_middleware(RequestBodyLimitMiddleware, **middleware_kwargs)
    return TestClient(app)


class DefaultBodyLimitTests(unittest.TestCase):
    def setUp(self):
        self.client = _echo_app({
            "max_body_bytes": 1024,
            "match_all": True,
            "exempt_paths": {"/api/v1/lab/upload-doc"},
        })

    def test_small_json_body_is_accepted(self):
        self.assertEqual(self.client.post("/api/v1/ping", json={"a": "b"}).status_code, 200)

    def test_oversized_body_on_ordinary_route_is_rejected(self):
        response = self.client.post("/api/v1/ping", content=b"x" * 4096,
                                    headers={"content-type": "application/json"})
        self.assertEqual(response.status_code, 413)

    def test_exempt_upload_route_keeps_its_own_limit(self):
        response = self.client.post("/api/v1/lab/upload-doc", content=b"x" * 4096)
        self.assertEqual(response.status_code, 200)

    def test_explicit_mode_still_limits_only_listed_paths(self):
        client = _echo_app({"max_body_bytes": 1024, "paths": {"/api/v1/ping"}})
        self.assertEqual(client.post("/api/v1/ping", content=b"x" * 4096).status_code, 413)
        self.assertEqual(client.post("/api/v1/lab/upload-doc", content=b"x" * 4096).status_code, 200)


class ReadinessViewTests(unittest.TestCase):
    def test_public_view_keeps_only_status_service_and_checks(self):
        payload = {
            "status": "ready",
            "service": "MediCore AI",
            "environment": "production",
            "checks": {"supabase": True, "schema": True},
            "schema_checks": {"healty_readiness_check": True},
            "data_readiness": {"eligible_record_counts": {"medicines": 10}},
            "check_type": "internal",
        }
        self.assertEqual(
            public_readiness_view(payload),
            {"status": "ready", "service": "MediCore AI", "checks": {"supabase": True, "schema": True}},
        )


class CronSecretMatchTests(unittest.TestCase):
    def test_match_requires_non_empty_equal_secrets(self):
        self.assertTrue(cron_secret_matches(" abc ", "abc"))
        self.assertFalse(cron_secret_matches("abc", ""))
        self.assertFalse(cron_secret_matches("", ""))
        self.assertFalse(cron_secret_matches(None, "abc"))
        self.assertFalse(cron_secret_matches("abd", "abc"))


class ApiDocsToggleTests(unittest.TestCase):
    def _docs_url_with(self, value: str) -> str:
        env = dict(os.environ, API_DOCS_ENABLED=value, PYTHONPATH=f"{BACKEND_ROOT}:{BACKEND_ROOT.parent}")
        result = subprocess.run(
            [sys.executable, "-c", "import app.main as m; print(repr(m.app.docs_url), repr(m.app.openapi_url))"],
            cwd=BACKEND_ROOT, env=env, capture_output=True, text=True, timeout=120,
        )
        self.assertEqual(result.returncode, 0, result.stderr[-800:])
        return result.stdout.strip().splitlines()[-1]

    def test_docs_disabled_removes_docs_and_schema_routes(self):
        self.assertEqual(self._docs_url_with("false"), "None None")

    def test_docs_enabled_by_default_path(self):
        self.assertEqual(self._docs_url_with("true"), "'/docs' '/openapi.json'")


if __name__ == "__main__":
    unittest.main()

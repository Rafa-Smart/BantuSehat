import sys
import unittest
import json
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.vision.gemini_skin_classifier import GeminiSkinClassifierGateway
from app.infrastructure.vision.gemini_wound_classifier import GeminiWoundClassifierGateway


class VisionProviderFailClosedTests(unittest.IsolatedAsyncioTestCase):
    @staticmethod
    def _wound_response(**overrides):
        parsed = {
            "wound_type_key": "burn_degree_2",
            "infection_signs": False,
            "tetanus_risk": False,
            "clinical_description": "Perkiraan visual, bukan diagnosis.",
        }
        parsed.update(overrides)

        class Response:
            def raise_for_status(self):
                return None

            @staticmethod
            def json():
                return {"candidates": [{"content": {"parts": [{"text": json.dumps(parsed)}]}}]}

        class Client:
            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                return None

            async def post(self, *_args, **_kwargs):
                return Response()

        return Client()

    @staticmethod
    def _skin_response(**overrides):
        parsed = {
            "predicted_class_code": "nv",
            "confidence": 0.83,
            "focal_box": [30, 40, 170, 180],
            "asymmetry_detected": False,
            "border_irregular": False,
            "detected_colors": ["brown"],
            "clinical_notes": "Perkiraan model; bukan diagnosis.",
        }
        parsed.update(overrides)

        class Response:
            def raise_for_status(self):
                return None

            @staticmethod
            def json():
                return {"candidates": [{"content": {"parts": [{"text": json.dumps(parsed)}]}}]}

        class Client:
            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                return None

            async def post(self, *_args, **_kwargs):
                return Response()

        return Client()

    async def test_skin_provider_never_generates_demo_classification_without_key(self):
        settings = SimpleNamespace(GEMINI_API_KEY="", GEMINI_MODEL="gemini-test", ENVIRONMENT="development")
        with patch("app.infrastructure.vision.gemini_skin_classifier.get_settings", return_value=settings):
            gateway = GeminiSkinClassifierGateway()
        with self.assertRaises(ThirdPartyServiceError):
            await gateway.classify_and_locate(b"synthetic image bytes")

    async def test_wound_provider_never_generates_demo_classification_without_key(self):
        settings = SimpleNamespace(GEMINI_API_KEY="", GEMINI_MODEL="gemini-test", ENVIRONMENT="development")
        with patch("app.infrastructure.vision.gemini_wound_classifier.get_settings", return_value=settings):
            gateway = GeminiWoundClassifierGateway()
        with self.assertRaises(ThirdPartyServiceError):
            await gateway.classify_wound(b"synthetic image bytes")

    async def test_skin_provider_rejects_untyped_visual_findings_and_confidence(self):
        settings = SimpleNamespace(GEMINI_API_KEY="test", GEMINI_MODEL="gemini-test", ENVIRONMENT="test")
        invalid_payloads = (
            {"asymmetry_detected": "false"},
            {"confidence": True},
            {"border_irregular": 1},
            {"detected_colors": "brown"},
            {"focal_box": [30.5, 40, 170, 180]},
        )
        for overrides in invalid_payloads:
            with self.subTest(overrides=overrides):
                with patch("app.infrastructure.vision.gemini_skin_classifier.get_settings", return_value=settings):
                    gateway = GeminiSkinClassifierGateway()
                with patch("app.infrastructure.vision.gemini_skin_classifier.httpx.AsyncClient",
                           return_value=self._skin_response(**overrides)):
                    with self.assertRaises(ThirdPartyServiceError):
                        await gateway.classify_and_locate(b"synthetic image bytes")

    async def test_skin_provider_accepts_complete_typed_response(self):
        settings = SimpleNamespace(GEMINI_API_KEY="test", GEMINI_MODEL="gemini-test", ENVIRONMENT="test")
        with patch("app.infrastructure.vision.gemini_skin_classifier.get_settings", return_value=settings):
            gateway = GeminiSkinClassifierGateway()
        with patch("app.infrastructure.vision.gemini_skin_classifier.httpx.AsyncClient",
                   return_value=self._skin_response()):
            result = await gateway.classify_and_locate(b"synthetic image bytes")
        self.assertEqual(result[0], "Tahi Lalat Jinak (Nevus Melanositik)")
        self.assertEqual(result[1], 0.83)
        self.assertEqual(result[3], (30, 40, 170, 180))

    async def test_vision_requests_keep_api_key_out_of_query_string(self):
        secret = "private-gemini-key"
        calls = []
        settings = SimpleNamespace(
            GEMINI_API_KEY=secret,
            GEMINI_MODEL="gemini-test",
            ENVIRONMENT="test",
        )

        class RecordingClient:
            def __init__(self, response_client):
                self.response_client = response_client

            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                return None

            async def post(self, url, **kwargs):
                calls.append((url, kwargs))
                return await self.response_client.post(url, **kwargs)

        skin_response = self._skin_response()
        with patch("app.infrastructure.vision.gemini_skin_classifier.get_settings", return_value=settings), patch(
            "app.infrastructure.vision.gemini_skin_classifier.httpx.AsyncClient",
            return_value=RecordingClient(skin_response),
        ):
            await GeminiSkinClassifierGateway().classify_and_locate(b"image")

        wound_response = self._wound_response()
        with patch("app.infrastructure.vision.gemini_wound_classifier.get_settings", return_value=settings), patch(
            "app.infrastructure.vision.gemini_wound_classifier.httpx.AsyncClient",
            return_value=RecordingClient(wound_response),
        ):
            await GeminiWoundClassifierGateway().classify_wound(b"image")

        self.assertEqual(len(calls), 2)
        for url, kwargs in calls:
            self.assertNotIn(secret, url)
            self.assertEqual(kwargs["headers"]["x-goog-api-key"], secret)

    async def test_wound_provider_rejects_truthy_string_tetanus_status(self):
        settings = SimpleNamespace(GEMINI_API_KEY="test", GEMINI_MODEL="gemini-test", ENVIRONMENT="test")
        with patch("app.infrastructure.vision.gemini_wound_classifier.get_settings", return_value=settings):
            gateway = GeminiWoundClassifierGateway()
        with patch("app.infrastructure.vision.gemini_wound_classifier.httpx.AsyncClient",
                   return_value=self._wound_response(tetanus_risk="false")):
            with self.assertRaises(ThirdPartyServiceError):
                await gateway.classify_wound(b"synthetic image bytes")

    async def test_wound_provider_accepts_complete_typed_response(self):
        settings = SimpleNamespace(GEMINI_API_KEY="test", GEMINI_MODEL="gemini-test", ENVIRONMENT="test")
        with patch("app.infrastructure.vision.gemini_wound_classifier.get_settings", return_value=settings):
            gateway = GeminiWoundClassifierGateway()
        with patch("app.infrastructure.vision.gemini_wound_classifier.httpx.AsyncClient",
                   return_value=self._wound_response()):
            result = await gateway.classify_wound(b"synthetic image bytes")
        self.assertEqual(result[0], "Luka Bakar Derajat 2 (Partial Thickness)")
        self.assertIsNone(result[1])
        self.assertIsNone(result[2])
        self.assertIsNone(result[3])
        self.assertIs(result[4], False)
        self.assertIs(result[5], False)


if __name__ == "__main__":
    unittest.main()

import unittest
from pathlib import Path
from unittest.mock import patch

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService
from app.infrastructure.spatial.nominatim_geocoding_gateway import (
    NominatimGeocodingGateway,
)
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway


class _BrokenHttpClient:
    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        return False

    async def get(self, *args, **kwargs):
        raise RuntimeError("https://nominatim.test/?q=HOME_ADDRESS_PRIVATE")

    async def post(self, *args, **kwargs):
        raise RuntimeError("private-coordinate=-6.2000,106.8000")


class SensitiveLoggingTests(unittest.IsolatedAsyncioTestCase):
    def test_application_has_no_raw_exception_trace_logging(self):
        root = Path(__file__).resolve().parents[1] / "app"
        for source_path in root.rglob("*.py"):
            source = source_path.read_text()
            self.assertNotRegex(source, r"logger\.exception\s*\(", str(source_path))
            self.assertNotRegex(
                source,
                r"logger\.(?:warning|error|info|debug)\s*\([^\n]*,\s*(?:e|exc|exception)\s*\)",
                str(source_path),
            )
            self.assertNotRegex(
                source,
                r"ThirdPartyServiceError\(f[^\n]*\{(?:e|exc)\}",
                str(source_path),
            )

    def test_seed_scripts_never_print_raw_provider_errors(self):
        root = Path(__file__).resolve().parents[2] / "scripts"
        for source_path in root.glob("seed_*.py"):
            source = source_path.read_text()
            with self.subTest(script=source_path.name):
                self.assertNotRegex(source, r"e\.read\(\)\.decode", str(source_path))
                self.assertNotRegex(
                    source,
                    r"print\([^\n]*\{(?:e|exc)\s*\}",
                    str(source_path),
                )
                self.assertNotRegex(source, r"(?:str|repr)\((?:e|exc)\)", str(source_path))

    async def test_nominatim_failure_does_not_log_search_address(self):
        from app.infrastructure.spatial import nominatim_geocoding_gateway as module

        with patch.object(module.httpx, "AsyncClient", _BrokenHttpClient):
            with self.assertLogs("healty.nominatim", level="WARNING") as captured:
                result = await NominatimGeocodingGateway().geocode(
                    "HOME_ADDRESS_PRIVATE"
                )
        self.assertIsNone(result)
        self.assertTrue(captured.output)
        self.assertNotIn("HOME_ADDRESS_PRIVATE", " ".join(captured.output))
        self.assertNotIn("nominatim.test", " ".join(captured.output))

    async def test_overpass_failure_does_not_log_patient_coordinates(self):
        from app.infrastructure.spatial import osm_overpass_gateway as module

        with patch.object(module.httpx, "AsyncClient", _BrokenHttpClient):
            with self.assertLogs("healty.osm_overpass", level="WARNING") as captured:
                with self.assertRaises(ThirdPartyServiceError):
                    await OsmOverpassGateway().search_nearby(
                        -6.2, 106.8, 5000, None
                    )
        messages = " ".join(captured.output)
        self.assertNotIn("-6.2", messages)
        self.assertNotIn("106.8", messages)
        self.assertNotIn("private-coordinate", messages)

    async def test_gemini_error_does_not_expose_api_key_or_prompt(self):
        from app.infrastructure.ai import gemini_clinical_service as module

        service = GeminiClinicalService(api_key="private-test-api-key")
        with patch.object(
            module.urllib.request,
            "urlopen",
            side_effect=RuntimeError("key=private-test-api-key symptom=private-symptom"),
        ):
            with self.assertLogs(module.__name__, level="ERROR") as captured:
                with self.assertRaises(ThirdPartyServiceError) as result:
                    service.generate_embedding("private-symptom")
        self.assertNotIn("private-test-api-key", str(result.exception))
        self.assertNotIn("private-symptom", str(result.exception))
        self.assertTrue(result.exception.__suppress_context__)
        self.assertNotIn("private-test-api-key", " ".join(captured.output))
        self.assertNotIn("private-symptom", " ".join(captured.output))


if __name__ == "__main__":
    unittest.main()

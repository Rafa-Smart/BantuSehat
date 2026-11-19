import contextlib
import importlib
import io
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
verify_connections = importlib.import_module("verify_connections")


class _Response:
    def __init__(self, payload, status=200):
        self.payload = payload
        self.status = status

    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def getcode(self):
        return self.status

    def read(self):
        return json.dumps(self.payload).encode()


class ConnectionVerifierTests(unittest.TestCase):
    def test_gemini_verifier_sends_key_in_header_not_query_string(self):
        output = io.StringIO()
        with patch.object(
            verify_connections.urllib.request,
            "urlopen",
            return_value=_Response({"models": [
                {"name": "models/gemini-embedding-001", "supportedGenerationMethods": ["embedContent"]},
                {"name": "models/gemini-2.5-flash", "supportedGenerationMethods": ["generateContent"]},
            ]}),
        ) as opener, contextlib.redirect_stdout(output):
            self.assertTrue(verify_connections.check_gemini("private-gemini-key"))

        request = opener.call_args.args[0]
        self.assertEqual(
            request.full_url,
            "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
        )
        headers = {key.lower(): value for key, value in request.header_items()}
        self.assertEqual(headers["x-goog-api-key"], "private-gemini-key")
        self.assertNotIn("private-gemini-key", request.full_url)
        self.assertNotIn("private-gemini-key", output.getvalue())

    def test_gemini_verifier_rejects_key_without_required_model_capabilities(self):
        output = io.StringIO()
        with patch.object(
            verify_connections.urllib.request,
            "urlopen",
            return_value=_Response({"models": [{
                "name": "models/gemini-embedding-001",
                "supportedGenerationMethods": ["embedContent"],
            }]}),
        ), contextlib.redirect_stdout(output):
            self.assertFalse(verify_connections.check_gemini("private-gemini-key"))
        self.assertIn("generateContent", output.getvalue())

    def test_supabase_verifier_requires_complete_live_schema_contract(self):
        complete = {name: True for name in verify_connections.REQUIRED_SCHEMA_CHECKS}
        output = io.StringIO()
        with patch.object(
            verify_connections.urllib.request,
            "urlopen",
            return_value=_Response(complete),
        ) as opener, contextlib.redirect_stdout(output):
            self.assertTrue(
                verify_connections.check_supabase(
                    "https://project.supabase.co", "sb_secret_test"
                )
            )

        request = opener.call_args.args[0]
        self.assertEqual(request.full_url, "https://project.supabase.co/rest/v1/rpc/healty_readiness_check")
        self.assertEqual(request.data, b"{}")
        self.assertNotIn("Bearer", request.headers.get("Authorization", ""))
        self.assertNotIn("sb_secret_test", output.getvalue())

        self.assertIn("patient_reminders", verify_connections.REQUIRED_SCHEMA_CHECKS)
        self.assertIn("patient_adherence_logs", verify_connections.REQUIRED_SCHEMA_CHECKS)

    def test_supabase_verifier_rejects_incomplete_schema(self):
        output = io.StringIO()
        with patch.object(
            verify_connections.urllib.request,
            "urlopen",
            return_value=_Response({"profiles": True}),
        ), contextlib.redirect_stdout(output):
            self.assertFalse(
                verify_connections.check_supabase(
                    "https://project.supabase.co", "service-key"
                )
            )

        self.assertIn("Skema Supabase belum lengkap", output.getvalue())
        self.assertIn("medical_rag_rpc", output.getvalue())

    def test_invalid_supabase_configuration_fails_without_network(self):
        with patch.object(verify_connections.urllib.request, "urlopen") as opener:
            self.assertFalse(verify_connections.check_supabase("", "service-key"))
            self.assertFalse(
                verify_connections.check_supabase(
                    "https://attacker.example", "service-key"
                )
            )
        opener.assert_not_called()

    def test_provider_exception_details_are_not_printed(self):
        output = io.StringIO()
        with patch.object(
            verify_connections.urllib.request,
            "urlopen",
            side_effect=RuntimeError("private-project-url sb_secret_private"),
        ), contextlib.redirect_stdout(output):
            self.assertFalse(
                verify_connections.check_supabase(
                    "https://project.supabase.co", "sb_secret_private"
                )
            )

        self.assertNotIn("private-project-url", output.getvalue())
        self.assertNotIn("sb_secret_private", output.getvalue())


if __name__ == "__main__":
    unittest.main()

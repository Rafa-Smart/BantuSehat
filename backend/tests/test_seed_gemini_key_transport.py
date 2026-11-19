import importlib
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))


class _Response:
    def __enter__(self):
        return self

    def __exit__(self, *_args):
        return False

    def read(self):
        return json.dumps({"embedding": {"values": [0.25]}}).encode()


class SeedGeminiKeyTransportTests(unittest.TestCase):
    def test_seeders_send_gemini_key_in_header_not_url(self):
        names = (
            "seed_medical_knowledge",
            "seed_multisource_knowledge",
            "seed_lab_guidelines",
            "seed_extended_knowledge",
            "seed_skin_guidelines",
            "seed_wound_guidelines",
            "seed_medicines",
        )
        for name in names:
            module = importlib.import_module(name)
            with self.subTest(script=name), patch.object(
                module.urllib.request,
                "urlopen",
                return_value=_Response(),
            ) as urlopen:
                module.get_gemini_embedding("sample", "private-gemini-key")
                request = urlopen.call_args.args[0]
                headers = {key.lower(): value for key, value in request.header_items()}
                self.assertNotIn("private-gemini-key", request.full_url)
                self.assertEqual(headers["x-goog-api-key"], "private-gemini-key")


if __name__ == "__main__":
    unittest.main()

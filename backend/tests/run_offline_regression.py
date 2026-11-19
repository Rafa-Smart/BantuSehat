"""Run API/security and legacy feature tests without contacting cloud services.

From the repo root: python backend/tests/run_offline_regression.py
This verifies software contracts, not medical accuracy or live integrations.
"""
import os
import asyncio
from pathlib import Path
import sys
import unittest
import urllib.error
import urllib.request
from unittest.mock import patch


def main() -> int:
    root = Path(__file__).resolve().parents[2]
    os.chdir(root)
    sys.path.insert(0, str(root / "backend"))
    for name in (
        "SUPABASE_URL",
        "SUPABASE_PUBLISHABLE_KEY",
        "SUPABASE_ANON_KEY",
        "SUPABASE_SECRET_KEY",
        "SUPABASE_SERVICE_ROLE_KEY",
        "GEMINI_API_KEY",
    ):
        os.environ[name] = ""
    os.environ["ENVIRONMENT"] = "test"
    import httpx
    from run_tests import CleanArchitectureBackendTests

    original_send = httpx.AsyncClient.send

    async def offline_send(client, request, *args, **kwargs):
        if isinstance(client._transport, httpx.ASGITransport):
            return await original_send(client, request, *args, **kwargs)
        raise httpx.ConnectError("External HTTP disabled by offline test runner", request=request)

    def offline_urlopen(request, *args, **kwargs):
        raise urllib.error.URLError("External HTTP disabled by offline test runner")

    async def inline_to_thread(function, /, *args, **kwargs):
        # Exercise use-case results without Python 3.14's 300-second executor
        # shutdown delay; this runner does not measure thread scheduling latency.
        return function(*args, **kwargs)

    suite = unittest.defaultTestLoader.discover(str(root / "backend/tests"), pattern="test_*.py")
    suite.addTests(unittest.defaultTestLoader.loadTestsFromTestCase(CleanArchitectureBackendTests))
    with patch.object(httpx.AsyncClient, "send", offline_send), patch.object(
        urllib.request, "urlopen", offline_urlopen
    ), patch.object(asyncio, "to_thread", inline_to_thread):
        result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


if __name__ == "__main__":
    raise SystemExit(main())

import sys
import unittest
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.database.supabase_medical_scan_storage import SupabaseMedicalScanStorage
from app.infrastructure.database.supabase_client import SupabaseClient


class FakeStorageClient:
    def __init__(self, fail_on_upload_number=None, fail_delete=False):
        self.uploads = []
        self.deletions = []
        self.fail_on_upload_number = fail_on_upload_number
        self.fail_delete = fail_delete

    async def upload_storage_object(self, bucket, path, content, content_type):
        self.uploads.append((bucket, path, content, content_type))
        if len(self.uploads) == self.fail_on_upload_number:
            raise ThirdPartyServiceError("provider unavailable")

    async def delete_storage_objects(self, bucket, paths):
        self.deletions.append((bucket, paths))
        if self.fail_delete:
            raise ThirdPartyServiceError("cleanup unavailable")


class MedicalScanStorageTests(unittest.IsolatedAsyncioTestCase):
    async def test_supabase_storage_client_sends_binary_upload_and_owner_scoped_delete(self):
        from unittest.mock import patch
        from types import SimpleNamespace

        calls = []

        class Response:
            def raise_for_status(self):
                return None

        class HttpClient:
            async def __aenter__(self):
                return self

            async def __aexit__(self, *_args):
                return None

            async def post(self, url, **kwargs):
                calls.append(("POST", url, kwargs))
                return Response()

            async def request(self, method, url, **kwargs):
                calls.append((method, url, kwargs))
                return Response()

        settings = SimpleNamespace(SUPABASE_URL="https://project.example", SUPABASE_SERVICE_ROLE_KEY="sb_secret_test-key")
        with patch("app.infrastructure.database.supabase_client.get_settings", return_value=settings):
            client = SupabaseClient()
        with patch("app.infrastructure.database.supabase_client.httpx.AsyncClient", return_value=HttpClient()):
            await client.upload_storage_object("medical-scans", "owner/derma/scan/original.jpg", b"image", "image/jpeg")
            await client.delete_storage_objects("medical-scans", ["owner/derma/scan/original.jpg"])

        upload_method, upload_url, upload = calls[0]
        self.assertEqual(upload_method, "POST")
        self.assertEqual(upload_url, "https://project.example/storage/v1/object/medical-scans/owner/derma/scan/original.jpg")
        self.assertEqual(upload["content"], b"image")
        self.assertEqual(upload["headers"]["x-upsert"], "false")
        delete_method, delete_url, delete = calls[1]
        self.assertEqual(delete_method, "DELETE")
        self.assertEqual(delete_url, "https://project.example/storage/v1/object/medical-scans")
        self.assertEqual(delete["json"], {"prefixes": ["owner/derma/scan/original.jpg"]})

    async def test_uploads_sanitized_artifacts_under_owner_scoped_paths(self):
        client = FakeStorageClient()
        storage = SupabaseMedicalScanStorage(client)
        user_id, scan_id = str(uuid4()), str(uuid4())

        paths = await storage.store_scan(
            user_id=user_id,
            scan_id=scan_id,
            scan_kind="derma",
            original_image=b"sanitized-jpeg",
            focus_overlay=b"focus-png",
        )

        prefix = f"{user_id}/derma/{scan_id}"
        self.assertEqual(paths, (f"{prefix}/original.jpg", f"{prefix}/focus-overlay.png"))
        self.assertEqual([upload[3] for upload in client.uploads], ["image/jpeg", "image/png"])
        self.assertTrue(all(upload[0] == "medical-scans" for upload in client.uploads))

    async def test_rejects_untrusted_path_segments(self):
        storage = SupabaseMedicalScanStorage(FakeStorageClient())
        with self.assertRaises(ValueError):
            await storage.store_scan(
                user_id="../other", scan_id=str(uuid4()), scan_kind="wound", original_image=b"image"
            )
        with self.assertRaises(ValueError):
            await storage.store_scan(
                user_id=str(uuid4()), scan_id=str(uuid4()), scan_kind="unknown", original_image=b"image"
            )

    async def test_delete_rejects_paths_outside_scan_artifact_namespace(self):
        client = FakeStorageClient()
        storage = SupabaseMedicalScanStorage(client)
        valid_owner, valid_scan = str(uuid4()), str(uuid4())
        for path in (
            "../other/derma/scan/original.jpg",
            f"{valid_owner}/../../{valid_scan}/original.jpg",
            f"{valid_owner}/derma/{valid_scan}/private-file.txt",
            f"{valid_owner}/derma/{valid_scan}/original.jpg/extra",
        ):
            with self.subTest(path=path):
                with self.assertRaises(ValueError):
                    await storage.delete_objects((path,))
        self.assertEqual(client.deletions, [])

    async def test_partial_upload_is_rolled_back_when_overlay_upload_fails(self):
        client = FakeStorageClient(fail_on_upload_number=2)
        storage = SupabaseMedicalScanStorage(client)
        with self.assertRaises(ThirdPartyServiceError):
            await storage.store_scan(
                user_id=str(uuid4()), scan_id=str(uuid4()), scan_kind="derma",
                original_image=b"original", focus_overlay=b"overlay",
            )
        self.assertEqual(len(client.deletions), 1)
        self.assertEqual(len(client.deletions[0][1]), 1)

    def test_private_storage_migration_scopes_uploads_and_clears_synthetic_paths(self):
        sql = (ROOT / "scripts/migration_private_medical_scan_storage.sql").read_text()
        setup = (ROOT / "scripts/setup_supabase_db.sql").read_text()
        self.assertIn("add column if not exists focus_overlay_path", sql)
        self.assertIn("storage.foldername(name))[1] = auth.uid()::text", sql)
        self.assertIn("scans|wounds", sql)
        for script in (sql, setup):
            self.assertIn("file_size_limit", script)
            self.assertIn("allowed_mime_types", script)
            self.assertIn("image/jpeg", script)
            self.assertIn("image/png", script)
            self.assertIn("set public = false", script.lower())
            self.assertIn("Users can access their own medical scans", script)
            self.assertIn("Restrict medical scan reads to owner", script)
            self.assertIn("Restrict medical scan uploads to owner", script)
            self.assertIn("Restrict client updates of medical scans", script)
            self.assertIn("Restrict client deletes of medical scans", script)
            self.assertIn("as restrictive", script.lower())
            self.assertIn("for update to anon, authenticated", script.lower())
            self.assertIn("for delete to anon, authenticated", script.lower())
            self.assertGreaterEqual(script.lower().count("bucket_id <> 'medical-scans'"), 3)


if __name__ == "__main__":
    unittest.main()

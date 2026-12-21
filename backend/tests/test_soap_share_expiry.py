import asyncio
import unittest
from datetime import datetime, timedelta, timezone
from pathlib import Path

from app.domain.services.share_expiry import is_share_expired
from app.infrastructure.database.supabase_soap_share_bundle_repository import (
    SupabaseSoapShareBundleRepository,
)
from app.infrastructure.database.supabase_soap_share_repository import (
    SupabaseSoapShareRepository,
)

ROOT = Path(__file__).resolve().parents[2]
NOW = datetime(2026, 12, 19, 12, 0, tzinfo=timezone.utc)


def _iso(delta: timedelta) -> str:
    return (NOW + delta).isoformat()


def _live_iso(delta: timedelta) -> str:
    # Repository membandingkan dengan jam sistem, jadi tes repository memakai waktu sekarang.
    return (datetime.now(timezone.utc) + delta).isoformat()


class ShareExpiryRuleTests(unittest.TestCase):
    def test_legacy_rows_without_expiry_stay_valid(self):
        self.assertFalse(is_share_expired({}, NOW))
        self.assertFalse(is_share_expired({"expires_at": None}, NOW))

    def test_future_expiry_is_valid_and_past_expiry_is_not(self):
        self.assertFalse(is_share_expired({"expires_at": _iso(timedelta(hours=1))}, NOW))
        self.assertTrue(is_share_expired({"expires_at": _iso(-timedelta(seconds=1))}, NOW))
        self.assertTrue(is_share_expired({"expires_at": _iso(timedelta())}, NOW))

    def test_zulu_suffix_and_naive_timestamps_are_understood(self):
        self.assertTrue(is_share_expired({"expires_at": "2026-12-19T11:00:00Z"}, NOW))
        self.assertFalse(is_share_expired({"expires_at": "2026-12-19T13:00:00"}, NOW))

    def test_malformed_expiry_fails_closed(self):
        self.assertTrue(is_share_expired({"expires_at": "bukan-tanggal"}, NOW))


class _Client:
    is_configured = True

    def __init__(self, rows):
        self.rows = rows

    async def get(self, table, params=None):
        return self.rows


class RepositoryExpiryTests(unittest.TestCase):
    def _by_token(self, repository_class, expires_at):
        row = {"id": "share-1", "token_hash": "h", "expires_at": expires_at}
        repository = repository_class(_Client([row]))
        return asyncio.run(repository.by_token("h"))

    def test_both_repositories_serve_live_and_legacy_links(self):
        for repository_class in (SupabaseSoapShareRepository, SupabaseSoapShareBundleRepository):
            for expires_at in (None, _live_iso(timedelta(days=1))):
                with self.subTest(repository=repository_class.__name__, expires_at=expires_at):
                    self.assertIsNotNone(self._by_token(repository_class, expires_at))

    def test_both_repositories_hide_expired_links(self):
        for repository_class in (SupabaseSoapShareRepository, SupabaseSoapShareBundleRepository):
            with self.subTest(repository=repository_class.__name__):
                self.assertIsNone(self._by_token(repository_class, _live_iso(-timedelta(days=1))))


class ShareExpiryMigrationTests(unittest.TestCase):
    def setUp(self):
        self.sql = (ROOT / "scripts/migration_soap_share_expiry.sql").read_text().lower()

    def test_column_is_nullable_so_existing_links_are_unchanged(self):
        self.assertNotIn("not null", self.sql)
        self.assertNotIn("update public.", self.sql)

    def test_both_share_tables_get_a_default_lifetime(self):
        for table in ("soap_shares", "soap_share_bundles"):
            with self.subTest(table=table):
                self.assertIn(f"alter table public.{table}\n  add column if not exists expires_at", self.sql)
        self.assertEqual(self.sql.count("set default (now() + interval '7 days')"), 2)


if __name__ == "__main__":
    unittest.main()

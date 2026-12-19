import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]
MIGRATION = ROOT / "scripts/migration_revoke_direct_client_writes.sql"
RUNBOOK = ROOT / "docs/NEW_SUPABASE_PROJECT_SETUP.md"

BACKEND_ONLY_TABLES = (
    "profiles", "consultations", "consultation_messages", "lab_records",
    "skin_records", "wound_records", "soap_records",
    "patient_measurement_records", "patient_screening_records",
    "patient_reminders", "patient_adherence_logs", "patient_doctor_handshakes",
)


class ClientWriteRevocationMigrationTests(unittest.TestCase):
    def setUp(self):
        self.sql = MIGRATION.read_text().lower()

    def test_facility_directory_gets_rls_and_a_verified_only_read_policy(self):
        self.assertIn(
            "alter table public.healthcare_facilities enable row level security", self.sql
        )
        self.assertRegex(self.sql, r"create policy .*verified healthcare facilities")
        self.assertIn("is_verified = true", self.sql)
        self.assertRegex(
            self.sql,
            r"revoke insert, update, delete, truncate\s+on public\.healthcare_facilities "
            r"from anon, authenticated",
        )

    def test_every_backend_only_table_loses_client_write_privileges(self):
        for table in BACKEND_ONLY_TABLES:
            with self.subTest(table=table):
                self.assertIn(f"'{table}'", self.sql)
        self.assertIn("revoke insert, update, delete, truncate on public.%i", self.sql)
        self.assertIn("from anon, authenticated", self.sql)

    def test_service_role_is_never_revoked(self):
        self.assertNotRegex(self.sql, r"revoke[^;]*service_role")

    def test_direct_scan_uploads_are_removed(self):
        for policy in (
            "authenticated users can upload medical scans",
            "restrict medical scan uploads to owner",
        ):
            with self.subTest(policy=policy):
                self.assertIn(f'drop policy if exists "{policy}"', self.sql)

    def test_migration_is_transactional_and_listed_before_the_lockdown_in_the_runbook(self):
        self.assertRegex(self.sql, r"^(--[^\n]*\n)+begin;")
        self.assertTrue(self.sql.rstrip().endswith("commit;"))
        listed = re.findall(r"scripts/(migration_[a-z0-9_]+\.sql)", RUNBOOK.read_text())
        # Later lockdown migrations build on this one, so it must not be the last entry.
        self.assertEqual(listed[-2], MIGRATION.name)
        self.assertEqual(listed[-1], "migration_lock_down_client_privileges.sql")


if __name__ == "__main__":
    unittest.main()

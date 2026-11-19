import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


class PatientRlsMigrationTests(unittest.TestCase):
    def test_upgrade_migration_restricts_every_patient_table_and_child_consultation(self):
        migration = (ROOT / "scripts/migration_patient_auth.sql").read_text().lower()
        hardening = (ROOT / "scripts/migration_patient_rls_hardening.sql").read_text().lower()

        for policy in (
            "patient_profile_row_owner",
            "patient_consultation_row_owner",
            "patient_message_row_owner",
        ):
            with self.subTest(policy=policy):
                self.assertIn(f"create policy {policy}", hardening)
        self.assertIn("as restrictive", hardening)
        self.assertIn("for all to anon, authenticated", hardening)
        self.assertIn("auth.uid() = id", hardening)
        self.assertIn("auth.uid() = user_id", hardening)
        self.assertIn("c.user_id = auth.uid()", hardening)
        for table in (
            "profiles", "consultations", "consultation_messages", "lab_records",
            "skin_records", "wound_records", "soap_records",
        ):
            self.assertIn(f"alter table public.{table} enable row level security", hardening)
        self.assertIn("patient_consultation_owner", migration)
        self.assertIn("as restrictive", migration)
        for table in ("lab_records", "skin_records", "wound_records", "soap_records"):
            self.assertIn(f"'{table}'", migration)

    def test_fresh_database_setup_has_equivalent_patient_owner_guards(self):
        setup = (ROOT / "scripts/setup_supabase_db.sql").read_text().lower()

        for policy in (
            "patient_profile_row_owner",
            "patient_consultation_row_owner",
            "patient_message_row_owner",
        ):
            with self.subTest(policy=policy):
                self.assertIn(f"create policy {policy}", setup)
        self.assertIn("as restrictive", setup)
        self.assertIn("for all to anon, authenticated", setup)
        self.assertIn("c.user_id = auth.uid()", setup)
        for table in ("lab_records", "skin_records", "wound_records", "soap_records"):
            self.assertIn(f"'{table}'", setup)


if __name__ == "__main__":
    unittest.main()

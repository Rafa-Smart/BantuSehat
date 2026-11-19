import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


class SupabaseMigrationManifestTests(unittest.TestCase):
    def test_new_project_runbook_lists_every_migration_once_in_dependency_order(self):
        runbook = (ROOT / "docs/NEW_SUPABASE_PROJECT_SETUP.md").read_text()
        listed = re.findall(r"scripts/(migration_[a-z0-9_]+\.sql)", runbook)
        actual = sorted(path.name for path in (ROOT / "scripts").glob("migration_*.sql"))

        self.assertEqual(len(listed), len(set(listed)), "Runbook has duplicate migrations")
        self.assertEqual(set(listed), set(actual), "Runbook and migration files differ")
        self.assertLess(
            listed.index("migration_patient_auth.sql"),
            listed.index("migration_patient_rls_hardening.sql"),
        )
        self.assertLess(
            listed.index("migration_healthcare_facilities.sql"),
            listed.index("migration_facility_status_tristate.sql"),
        )
        self.assertLess(
            listed.index("migration_medical_knowledge_hybrid_search.sql"),
            listed.index("migration_clinical_knowledge_review_gate.sql"),
        )
        self.assertLess(
            listed.index("migration_patient_api_rate_limits.sql"),
            listed.index("migration_backend_readiness_probe.sql"),
        )
        self.assertLess(
            listed.index("migration_triage_unknown_urgency.sql"),
            listed.index("migration_revoke_unverified_triage_levels.sql"),
        )

    def test_baseline_and_upgrade_remove_unverified_low_acuity_defaults(self):
        baseline = (ROOT / "scripts/setup_supabase_db.sql").read_text()
        migration = (ROOT / "scripts/migration_revoke_unverified_triage_levels.sql").read_text()

        self.assertRegex(baseline, r"urgency\s+triage_urgency\s+default\s+'unknown'")
        self.assertIn("alter column urgency set default 'unknown'", migration)
        self.assertIn("where urgency in ('green', 'yellow')", migration)
        self.assertIn("set urgency = 'unknown'", migration)
        self.assertIn("Triase belum dinilai", migration)


if __name__ == "__main__":
    unittest.main()

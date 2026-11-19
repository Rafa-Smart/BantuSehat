import asyncio
import sys
import unittest
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.domain.entities.triage import TriageUrgency
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository


class TriageRepositoryContractTests(unittest.TestCase):
    def repository_for(self, row):
        async def get(_table, _params):
            return [row]

        return SupabaseTriageRepository(SimpleNamespace(get=get))

    def test_missing_urgency_never_defaults_to_green(self):
        finding = asyncio.run(self.repository_for({
            "chief_complaint": "Keluhan belum dinilai",
            "is_emergency": False,
            "cited_sources": [],
        }).get_latest_session("patient"))

        self.assertEqual(finding.urgency, TriageUrgency.UNKNOWN)
        self.assertFalse(finding.is_emergency)

    def test_legacy_low_acuity_and_truthy_string_flags_fail_safe(self):
        for urgency in ("green", "yellow"):
            with self.subTest(urgency=urgency):
                finding = asyncio.run(self.repository_for({
                    "chief_complaint": "Keluhan lama",
                    "urgency": urgency,
                    "is_emergency": False,
                    "cited_sources": [],
                }).get_latest_session("patient"))
                self.assertEqual(finding.urgency, TriageUrgency.UNKNOWN)

        invalid = asyncio.run(self.repository_for({
            "chief_complaint": "Keluhan",
            "urgency": "green",
            "is_emergency": "false",
            "cited_sources": [],
        }).get_latest_session("patient"))
        self.assertIsNone(invalid)

    def test_red_urgency_cannot_be_cleared_by_false_emergency_flag(self):
        finding = asyncio.run(self.repository_for({
            "chief_complaint": "Sesak",
            "urgency": "red",
            "is_emergency": False,
            "cited_sources": [],
        }).get_latest_session("patient"))

        self.assertEqual(finding.urgency, TriageUrgency.RED)
        self.assertTrue(finding.is_emergency)
        self.assertIn("119", finding.emergency_instruction)


if __name__ == "__main__":
    unittest.main()

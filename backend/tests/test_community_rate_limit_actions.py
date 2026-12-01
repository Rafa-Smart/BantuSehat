"""Ensure Python COMMUNITY_RATE_LIMIT_ACTIONS matches SQL migration allowlist."""

import re
import unittest
from pathlib import Path

from app.application.services.community_service import COMMUNITY_RATE_LIMIT_ACTIONS


class CommunityRateLimitActionParityTests(unittest.TestCase):
    def test_python_actions_match_sql_migration(self):
        repo_root = Path(__file__).resolve().parents[2]
        sql = (repo_root / "scripts" / "migration_community_social_v2.sql").read_text(encoding="utf-8")

        matches = re.findall(
            r"(?:action|p_action)\s+(?:not\s+)?in\s*\(([^)]+)\)",
            sql,
            flags=re.IGNORECASE,
        )
        self.assertGreaterEqual(len(matches), 2, "Expected check constraint and RPC allowlist in SQL")
        for group in matches:
            sql_actions = set(re.findall(r"'([a-z_]+)'", group))
            self.assertEqual(sql_actions, set(COMMUNITY_RATE_LIMIT_ACTIONS))


if __name__ == "__main__":
    unittest.main()

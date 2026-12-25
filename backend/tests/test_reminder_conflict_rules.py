import unittest
from datetime import datetime, timezone

from app.domain.services.reminder_conflict_rules import clamp_to_now, is_stale_write


class ReminderConflictRulesTests(unittest.TestCase):
    def test_older_active_copy_is_stale_after_remote_delete(self):
        self.assertTrue(is_stale_write("2026-12-25T08:00:00Z", "2026-12-25T09:00:00+00:00"))

    def test_newer_copy_wins(self):
        self.assertFalse(is_stale_write("2026-12-25T10:00:00Z", "2026-12-25T09:00:00Z"))

    def test_new_row_never_stale(self):
        self.assertFalse(is_stale_write(None, None))

    def test_missing_client_time_is_stale_when_server_has_row(self):
        self.assertTrue(is_stale_write(None, "2026-12-25T09:00:00Z"))

    def test_future_client_clock_is_clamped(self):
        now = datetime(2026, 12, 25, 9, tzinfo=timezone.utc)
        future = datetime(2027, 1, 1, tzinfo=timezone.utc)
        self.assertEqual(clamp_to_now(future, now), now)


if __name__ == "__main__":
    unittest.main()

import unittest
from datetime import datetime, timedelta, timezone

from app.application.services.community.constants import CommunityError
from app.application.services.community.slot_window import validate_slot_window

NOW = datetime(2026, 12, 25, 8, 0, tzinfo=timezone.utc)


class SlotWindowTests(unittest.TestCase):
    def test_boleh_tepat_lima_menit_lagi(self):
        validate_slot_window(NOW + timedelta(minutes=5), NOW + timedelta(minutes=5), NOW)

    def test_menolak_kurang_dari_lima_menit(self):
        with self.assertRaises(CommunityError):
            validate_slot_window(NOW + timedelta(minutes=4), NOW + timedelta(minutes=4), NOW)

    def test_dua_puluh_menit_lagi_sekarang_boleh(self):
        validate_slot_window(NOW + timedelta(minutes=20), NOW + timedelta(minutes=20), NOW)

    def test_menolak_lebih_dari_enam_puluh_hari(self):
        with self.assertRaises(CommunityError):
            validate_slot_window(NOW + timedelta(days=1), NOW + timedelta(days=61), NOW)


if __name__ == "__main__":
    unittest.main()

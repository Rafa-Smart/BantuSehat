import unittest
from datetime import datetime, timedelta, timezone

from app.application.services.community.no_show_rule import is_no_show

START = datetime(2026, 12, 25, 9, 0, tzinfo=timezone.utc)
STARTS_AT = START.isoformat()


class NoShowRuleTests(unittest.TestCase):
    def test_belum_lewat_lima_menit_tidak_ditutup(self):
        self.assertFalse(is_no_show("confirmed", STARTS_AT, None, START + timedelta(minutes=4, seconds=59)))

    def test_lewat_lima_menit_tanpa_pasien_ditutup(self):
        self.assertTrue(is_no_show("confirmed", STARTS_AT, None, START + timedelta(minutes=5)))

    def test_pasien_sudah_masuk_tidak_ditutup(self):
        self.assertFalse(is_no_show("confirmed", STARTS_AT, START.isoformat(), START + timedelta(minutes=30)))

    def test_hanya_janji_terkonfirmasi(self):
        for status in ("requested", "declined", "cancelled", "completed", "no_show"):
            self.assertFalse(is_no_show(status, STARTS_AT, None, START + timedelta(hours=1)))

    def test_tanpa_jadwal_tidak_ditutup(self):
        self.assertFalse(is_no_show("confirmed", None, None, START + timedelta(hours=1)))


if __name__ == "__main__":
    unittest.main()

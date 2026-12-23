import unittest

from app.domain.services.reminder_draft_rules import (
    catalog_ref_from_source_url,
    extract_medicine_names,
    is_reminder_request,
    parse_times,
)

TIME_CASES = [
    ("jam 3 sore", ["15:00"], False),
    ("pukul 7 pagi", ["07:00"], False),
    ("jam 8 malam", ["20:00"], False),
    ("jam 12 malam", ["00:00"], False),
    ("jam 12 siang", ["12:00"], False),
    ("jam 1 siang", ["13:00"], False),
    ("jam 12 pagi", ["00:00"], False),
    ("jam 12 sore", ["12:00"], False),
    ("jam 1 dini hari", ["01:00"], False),
    ("jam 12 dini hari", ["00:00"], False),
    ("jam 7 pagi dan jam 3 sore", ["07:00", "15:00"], False),
    ("08.30", ["08:30"], False),
    ("08:30", ["08:30"], False),
    ("19.30 malam", ["19:30"], False),
    ("pukul 13:15", ["13:15"], False),
    ("jam 7 pagi, jam 7 pagi", ["07:00"], False),
    ("jam 25 pagi", [], False),
    ("jam 5:75", [], False),
    ("jam 3", [], True),
    ("pukul 3", [], True),
    ("jam 3 dan jam 9 malam", ["21:00"], False),
    ("tiap hari", [], False),
    ("tidak ada jam sama sekali", [], False),
    ("jam 6 sore sampai jam 9 malam", ["18:00", "21:00"], False),
    ("setiap 8 jam", [], False),
    ("JAM 3 SORE", ["15:00"], False),
    ("jam 14 pagi", [], False),
    ("pukul 0 malam", [], False),
    ("jam 11 malam", ["23:00"], False),
    ("jam 10 siang", ["22:00"], False),
    ("jam 4 dini hari", ["04:00"], False),
    ("13.00", ["13:00"], False),
    ("tolong jam 2 siang ya", ["14:00"], False),
]

REQUEST_CASES = [
    ("buatkan pengingat obat paracetamol", True),
    ("ingatkan saya minum obat jam 7", True),
    ("tolong alarm obat tiap hari", True),
    ("atur jadwal minum vitamin c", True),
    ("reminder obat ibuprofen", True),
    ("saya pusing sejak kemarin", False),
    ("apa penyebab demam", False),
    ("bagaimana cara minum obat yang benar", False),
    ("mengingat kembali riwayat saya", False),
]

NAME_CASES = [
    ("buatkan pengingat obat paracetamol, ibuprofen dan vitamin c tiap hari jam 3 sore",
     ["paracetamol", "ibuprofen", "vitamin c"]),
    ("ingatkan saya minum amoksisilin jam 8 pagi", ["amoksisilin"]),
    ("pengingat obat antasida serta omeprazol setiap hari", ["antasida", "omeprazol"]),
    ("tolong buatkan pengingat obat cetirizine. jam 7 pagi", ["cetirizine"]),
    ("pengingat tanpa nama obat jam 7 pagi", []),
    ("obat", []),
    ("minum obat", []),
    ("pengingat obat metformin & glimepirid jam 6 pagi", ["metformin", "glimepirid"]),
    ("buatkan pengingat obat paracetamol, paracetamol jam 3 sore", ["paracetamol"]),
]


class ReminderTimeParsingTests(unittest.TestCase):
    def test_time_phrases(self):
        for text, expected_times, ambiguous in TIME_CASES:
            with self.subTest(text=text):
                times, is_ambiguous = parse_times(text)
                self.assertEqual(times, expected_times)
                self.assertEqual(is_ambiguous, ambiguous)

    def test_at_most_six_times_per_day(self):
        text = " dan ".join(f"jam {h} pagi" for h in range(1, 9))
        times, _ = parse_times(text)
        self.assertEqual(len(times), 6)


class ReminderIntentTests(unittest.TestCase):
    def test_request_detection(self):
        for text, expected in REQUEST_CASES:
            with self.subTest(text=text):
                self.assertEqual(is_reminder_request(text), expected)

    def test_medicine_name_extraction(self):
        for text, expected in NAME_CASES:
            with self.subTest(text=text):
                self.assertEqual(extract_medicine_names(text), expected)

    def test_names_are_capped(self):
        letters = ["alfa", "beta", "gama", "delta", "epsilon", "zeta", "eta", "teta", "iota", "kappa", "lambda", "mu"]
        text = "pengingat obat " + ", ".join(letters)
        self.assertEqual(len(extract_medicine_names(text)), 10)


class CatalogRefTests(unittest.TestCase):
    def test_only_official_detail_links_yield_a_ref(self):
        self.assertEqual(
            catalog_ref_from_source_url("https://cekbpom.pom.go.id/produk/EREG1/05/detail"),
            "EREG1.05",
        )
        self.assertIsNone(catalog_ref_from_source_url("http://cekbpom.pom.go.id/produk/EREG1/05/detail"))
        self.assertIsNone(catalog_ref_from_source_url("https://cekbpom.pom.go.id.evil.test/produk/EREG1/05/detail"))
        self.assertIsNone(catalog_ref_from_source_url("https://cekbpom.pom.go.id/produk/x/y/detail"))
        self.assertIsNone(catalog_ref_from_source_url(None))


if __name__ == "__main__":
    unittest.main()

"""Penjelasan scan hanya berisi data yang ada; hal tak diketahui dinyatakan tak diketahui."""

import unittest

from app.domain.entities.skin_record import ABCDEAssessment
from app.domain.services.scan_explanation import build_skin_explanation, build_wound_explanation


def _abcde(**kw):
    base = dict(asymmetry_detected=False, border_irregular=False, color_variation_count=1,
                detected_colors=["tan"], estimated_diameter_mm=None, evolving_signs=None, clinical_notes="")
    base.update(kw)
    return ABCDEAssessment(**base)


def _skin(abcde, risk="moderate", initial_high=False, scope=True, conf=0.8, flags=()):
    return build_skin_explanation(
        predicted_class="Nevus", confidence=conf, final_risk=risk, initial_high=initial_high, abcde=abcde,
        visual_description="Bercak cokelat berbatas jelas pada kulit.", scope_passed=scope,
        profile_flags=flags, citation_count=0,
    )


def _texts(expl, section_id):
    return [i["text"] for s in expl["sections"] if s["id"] == section_id for i in s["items"]]


class SkinExplanationTest(unittest.TestCase):
    def test_unknown_diameter_and_history_are_stated_not_assumed(self):
        expl = _skin(_abcde(asymmetry_detected=True))
        joined = " ".join(_texts(expl, "kriteria") + _texts(expl, "batas"))
        self.assertIn("belum dapat diukur", joined)
        self.assertIn("belum Anda jawab", joined)

    def test_reason_matches_positive_count(self):
        expl = _skin(_abcde(asymmetry_detected=True, border_irregular=True))
        self.assertIn("2 dari 5", _texts(expl, "alasan")[0])

    def test_high_from_model_class_is_disclosed(self):
        expl = _skin(_abcde(), risk="high", initial_high=True)
        self.assertIn("kelas awal", _texts(expl, "alasan")[0])

    def test_out_of_scope_skips_abcde(self):
        expl = _skin(_abcde(), risk="unknown", scope=False)
        self.assertEqual(_texts(expl, "kriteria"), [])
        self.assertIn("di luar cakupan", _texts(expl, "alasan")[0])

    def test_every_item_has_a_known_source_and_notice_present(self):
        expl = _skin(_abcde(), flags=["Usia 60 tahun ke atas"])
        self.assertTrue(expl["notice"])
        for section in expl["sections"]:
            for item in section["items"]:
                self.assertIn(item["source"], {"ai", "aturan", "pasien", "profil"})
        self.assertIn("tidak mengubah tingkat risiko", " ".join(_texts(expl, "profil")))

    def test_low_confidence_warning(self):
        self.assertIn("lemah", " ".join(_texts(_skin(_abcde(), conf=0.3), "batas")))


class WoundExplanationTest(unittest.TestCase):
    def _wound(self, **kw):
        base = dict(wound_type="Luka Lecet", description="Kulit terkelupas dangkal.", base_level="green",
                    final_level="green", infection_signs=False, tetanus_flag=False, min_days=None,
                    max_days=None, healing_phase=None, profile_flags=[], citation_count=2, first_aid_count=3)
        base.update(kw)
        return build_wound_explanation(**base)

    def test_escalation_reason_names_actual_cause(self):
        expl = self._wound(final_level="yellow", infection_signs=True)
        reason = _texts(expl, "alasan")[0]
        self.assertIn("dinaikkan", reason)
        self.assertIn("infeksi", reason)

    def test_no_escalation_says_so(self):
        self.assertIn("tidak ada faktor", _texts(self._wound(), "alasan")[0])

    def test_missing_estimate_is_not_invented(self):
        batas = " ".join(_texts(self._wound(), "batas"))
        self.assertIn("tidak tersedia", batas)
        self.assertNotIn("hari berasal", batas)

    def test_estimate_shown_only_when_present(self):
        batas = " ".join(_texts(self._wound(min_days=7, max_days=14), "batas"))
        self.assertIn("7-14 hari", batas)

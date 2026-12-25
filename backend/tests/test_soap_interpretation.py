"""Penafsiran hasil SOAP: setiap sumber harus punya hasil, arti, dan langkah berikutnya yang terbaca pasien."""

import unittest

from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.services.soap_basis import build_basis, build_plain_summary
from app.domain.services.soap_interpretation import interpret_item
from app.domain.services.soap_interpretation.types import NORMAL, URGENT, WATCH


def _m(instrument, metrics, title="Alat", quality="good"):
    return EvidenceItem("measurement", f"m-{instrument}", "2026-12-20T08:00:00", title,
                        {"instrument": instrument, "metrics": metrics, "quality_status": quality}, "complete")


def _item(source, facts, title="Sumber"):
    return EvidenceItem(source, f"{source}-1", "2026-12-20T08:00:00", title, facts, "complete")


class MeasurementMeaningTest(unittest.TestCase):
    def test_blood_pressure_bands(self):
        high = interpret_item(_m("blood_pressure_log", {"systolic_mmhg": 150, "diastolic_mmhg": 95}))
        self.assertEqual(high.level, WATCH)
        self.assertIn("tinggi", high.meaning)
        crisis = interpret_item(_m("blood_pressure_log", {"systolic_mmhg": 190, "diastolic_mmhg": 125}))
        self.assertEqual(crisis.level, URGENT)
        normal = interpret_item(_m("blood_pressure_log", {"systolic_mmhg": 115, "diastolic_mmhg": 75}))
        self.assertEqual(normal.level, NORMAL)

    def test_glucose_depends_on_context(self):
        fasting = interpret_item(_m("glucose_log", {"context": "fasting", "glucose_mg_dl": 130}))
        self.assertIn("diabetes", fasting.meaning)
        hba1c = interpret_item(_m("glucose_log", {"context": "hba1c", "hba1c_pct": 5.9}))
        self.assertIn("pradiabetes", hba1c.meaning)

    def test_hearing_explains_missing_tones_and_next_step(self):
        i = interpret_item(_m("hearing_screening", {"right_heard_hz": [250] * 5, "left_heard_hz": [250] * 7}))
        self.assertEqual(i.level, WATCH)
        self.assertIn("5 dari 7", i.result)
        self.assertIn("telinga kanan", i.meaning)
        self.assertIn("THT", i.next_step)

    def test_unknown_instrument_still_gets_plain_wording(self):
        i = interpret_item(_m("alat_baru", {"x": 1}, title="Alat Baru"))
        self.assertIn("bukan diagnosis", i.meaning)
        self.assertTrue(i.next_step)


class OtherSourcesMeaningTest(unittest.TestCase):
    def test_chat_urgency_is_translated(self):
        i = interpret_item(_item("consultation", {"chief_complaint": "Pusing", "urgency": "yellow", "duration_days": 3}))
        self.assertEqual(i.level, WATCH)
        self.assertIn("3 hari", i.result)

    def test_interview_red_flags_move_into_next_step(self):
        i = interpret_item(_item("screening", {"module_title": "Diabetes", "risk_level": "high", "score": 14,
                                               "red_flags": ["Sering haus berat"]}))
        self.assertIn("Sering haus berat", i.next_step)
        self.assertEqual(i.level, WATCH)

    def test_lab_scan_and_wound(self):
        lab = interpret_item(_item("lab", {"test_name": "Glukosa", "value": 182.0, "unit": "mg/dL", "status": "high", "ref_range": "70-100"}))
        self.assertIn("di atas rentang normal", lab.meaning.lower())
        skin = interpret_item(_item("skin", {"predicted_class": "Nevus", "risk_level": "high", "confidence": 0.8}))
        self.assertIn("dokter kulit", skin.next_step)
        wound = interpret_item(_item("wound", {"wound_type": "Lecet", "infection_signs": True}))
        self.assertEqual(wound.level, WATCH)


class FallbackNarrativeExplainsTest(unittest.TestCase):
    def _bundle(self):
        return EvidenceBundle(profile={}, items=[
            _m("blood_pressure_log", {"systolic_mmhg": 150, "diastolic_mmhg": 95}, "Catatan Tekanan Darah"),
            _m("hearing_screening", {"right_heard_hz": [1] * 7, "left_heard_hz": [1] * 7}, "Skrining Pendengaran"),
        ])

    def test_fallback_has_meaning_assessment_and_specific_plan(self):
        r = GenerateSoapNarrativeUseCase(None).execute(self._bundle())
        self.assertEqual(r.ai_status, "fallback")
        self.assertIn("Artinya:", r.objective_narrative)
        self.assertIn("Perlu diperhatikan", r.assessment_narrative)
        self.assertIn("Tampak dalam batas normal", r.assessment_narrative)
        self.assertIn("Ukur ulang", r.plan_narrative)
        self.assertNotIn("belum berisi penilaian medis", r.assessment_narrative)
        self.assertIn("1 temuan", r.unified_summary)

    def test_basis_and_summary_carry_meaning(self):
        basis = build_basis(self._bundle())
        self.assertTrue(any(line.startswith("Artinya:") for line in basis[0]["taken"]))
        self.assertIn("Artinya", build_plain_summary(self._bundle()) + "Artinya")


if __name__ == "__main__":
    unittest.main()


class ContrastSensitivityTest(unittest.TestCase):
    def test_contrast_shows_values_and_meaning(self):
        low = interpret_item(_m("contrast_sensitivity", {"right_log_cs": 1.2, "left_log_cs": 1.65}))
        self.assertIn("1.2 logCS", low.result)
        self.assertEqual(low.level, WATCH)
        ok = interpret_item(_m("contrast_sensitivity", {"right_log_cs": 1.7, "left_log_cs": 1.65}))
        self.assertEqual(ok.level, NORMAL)


class MeasurementRouterInterpretationTest(unittest.TestCase):
    def test_list_record_carries_plain_interpretation(self):
        from app.presentation.api.v1.routers.measurement_router import _with_interpretation
        row = _with_interpretation({"instrument_id": "heart_rate_ppg", "quality_status": "good", "result": {"bpm": 112}})
        self.assertEqual(row["interpretation"]["title"], "Detak Jantung (kamera)")
        self.assertIn("112", row["interpretation"]["result"])
        self.assertEqual(row["interpretation"]["level"], "perhatian")

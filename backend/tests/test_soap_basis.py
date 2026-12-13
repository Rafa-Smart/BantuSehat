"""Rangkuman dan dasar penyusunan SOAP: hanya dari data yang ada, per sumber, bahasa awam."""

import unittest

from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.entities.soap_record import SoapEntry
from app.domain.services.soap_basis import build_basis, build_plain_summary, describe_item
from app.domain.services.soap_integrity import _entry_payload


def _bundle():
    return EvidenceBundle(
        profile={},
        items=[
            EvidenceItem("screening", "s1", "2026-12-10T08:00:00", "Skrining", {
                "module_title": "Diabetes", "risk_level": "high", "score": 14, "summary": "Gula tinggi",
                "red_flags": ["Sering haus berat"], "answers": {"a": 1, "b": 2}}, "complete"),
            EvidenceItem("measurement", "m1", "2026-12-11T08:00:00", "Detak Jantung",
                         {"metrics": {"bpm": 96}, "quality_status": "good"}, "complete"),
            EvidenceItem("lab", "l1", "2026-12-09T08:00:00", "Glukosa", {
                "test_name": "Glukosa Puasa", "value": 182.0, "unit": "mg/dL", "status": "high",
                "ref_range": "70-100"}, "complete"),
            EvidenceItem("skin", "k1", "2026-12-08T08:00:00", "DermaScan", {
                "predicted_class": "Nevus", "risk_level": "moderate", "confidence": 0.71}, "partial", ["diameter"]),
        ],
        completeness=["DermaScan: diameter tidak terukur"],
    )


class SoapBasisTest(unittest.TestCase):
    def test_each_source_explains_why_it_is_in_the_note(self):
        basis = build_basis(_bundle())
        self.assertEqual([b["source_type"] for b in basis], ["screening", "measurement", "lab", "skin"])
        self.assertIn("wawancara ai", basis[0]["reason"].lower())
        self.assertIn("2026-12-10", basis[0]["reason"])
        self.assertIn("Keluhan (S)", basis[0]["affects"])
        self.assertIn("Pemeriksaan (O)", basis[1]["affects"])

    def test_urgency_is_attributed_to_the_interview_when_no_chat(self):
        basis = build_basis(_bundle())
        self.assertTrue(any("urgensi" in a for a in basis[0]["affects"]))
        self.assertFalse(any("urgensi" in a for b in basis[1:] for a in b["affects"]))

    def test_only_recorded_values_are_written(self):
        lines = " ".join(describe_item(_bundle().items[2]))
        self.assertIn("182.0 mg/dL", lines)
        self.assertIn("di atas rentang normal", lines)
        self.assertIn("70-100", lines)

    def test_missing_pieces_are_stated_not_invented(self):
        basis = build_basis(_bundle())
        self.assertIn("diameter belum tercatat.", basis[3]["limits"])
        empty = describe_item(EvidenceItem("measurement", "m", "2026-01-01", "X", {"metrics": None}, "partial"))
        self.assertIn("tidak ada nilai tercatat", " ".join(empty))

    def test_summary_lists_each_source_and_is_not_a_diagnosis(self):
        summary = build_plain_summary(_bundle())
        for label in ("Wawancara AI", "Deteksi dini", "Hasil lab", "Scan kulit"):
            self.assertIn(label, summary)
        self.assertIn("bukan diagnosis", summary)
        self.assertIn("Belum lengkap", summary)
        self.assertEqual(build_plain_summary(EvidenceBundle(profile={}, items=[])), "")


class LegacyHashCompatibilityTest(unittest.TestCase):
    def test_entry_without_new_fields_hashes_like_before(self):
        entry = SoapEntry(entry_id="e", created_at="t")
        payload = _entry_payload(entry)
        self.assertNotIn("plain_summary", payload)
        self.assertNotIn("basis", payload)

    def test_entry_with_new_fields_is_covered_by_the_hash(self):
        entry = SoapEntry(entry_id="e", created_at="t", plain_summary="x", basis=[{"a": 1}])
        payload = _entry_payload(entry)
        self.assertEqual(payload["plain_summary"], "x")
        self.assertEqual(payload["basis"], [{"a": 1}])

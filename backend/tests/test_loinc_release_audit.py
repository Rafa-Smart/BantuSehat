import csv
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
from app.infrastructure.standards.loinc_release_audit import audit_loinc_release


class LoincReleaseAuditTests(unittest.TestCase):
    def write_csv(self, path, rows, columns=None):
        columns = columns or ["LOINC_NUM", "LONG_COMMON_NAME", "STATUS", "CLASS"]
        with path.open("w", newline="", encoding="utf-8") as handle:
            writer = csv.DictWriter(handle, fieldnames=columns)
            writer.writeheader()
            writer.writerows(rows)

    def test_report_matches_metadata_without_modifying_mapping(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "LoincTable.csv"
            self.write_csv(source, [{"LOINC_NUM": "718-7", "LONG_COMMON_NAME": "Hemoglobin [Mass/volume] in Blood", "STATUS": "ACTIVE", "CLASS": "HEM/BC"}])
            mapping = {"canonical_name": "Hemoglobin", "loinc_code": "718-7", "male_range": (1, 2)}
            report = audit_loinc_release(source, "2.83", [mapping])
            self.assertEqual(report["summary"]["active_code_count"], 1)
            self.assertTrue(report["entries"][0]["clinical_mapping_review_required"])
            self.assertEqual(mapping["male_range"], (1, 2))
            self.assertFalse(report["summary"]["clinical_values_changed"])

    def test_missing_code_is_reported_for_review(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "LoincTable.csv"
            self.write_csv(source, [])
            report = audit_loinc_release(source, "test", [{"canonical_name": "X", "loinc_code": "1-1"}])
            self.assertEqual(report["entries"][0]["official_status"], "MISSING")
            self.assertEqual(report["summary"]["non_active_or_missing_count"], 1)

    def test_duplicate_codes_and_wrong_schema_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            source = Path(tmp) / "LoincTable.csv"
            row = {"LOINC_NUM": "718-7", "LONG_COMMON_NAME": "Hb", "STATUS": "ACTIVE", "CLASS": "x"}
            self.write_csv(source, [row, row])
            with self.assertRaises(ValueError):
                audit_loinc_release(source, "2.83", [])
            self.write_csv(source, [], columns=["CODE"])
            with self.assertRaises(ValueError):
                audit_loinc_release(source, "2.83", [])


if __name__ == "__main__":
    unittest.main()

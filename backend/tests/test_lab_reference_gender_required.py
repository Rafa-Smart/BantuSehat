import unittest
import sys
from pathlib import Path
from unittest.mock import AsyncMock, patch
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

from pydantic import ValidationError

from app.infrastructure.standards.loinc_kemenkes_dictionary import (
    LOINC_KEMENKES_MASTER,
    evaluate_lab_value,
)
from app.domain.entities.lab_record import LabValueStatus
from app.presentation.api.v1.schemas.lab_schemas import LabScanTextRequest
from app.presentation.api.v1.routers.lab_router import scan_lab_text
from fastapi import HTTPException


class LabReferenceGenderTests(unittest.IsolatedAsyncioTestCase):
    def test_sex_specific_ranges_require_explicit_selection(self):
        hemoglobin = next(
            item for item in LOINC_KEMENKES_MASTER
            if item['loinc_code'] == '718-7'
        )
        male_status, _, male_min, _ = evaluate_lab_value(hemoglobin, 12.0, 'male')
        female_status, _, female_min, _ = evaluate_lab_value(hemoglobin, 12.0, 'female')
        self.assertEqual(male_status, LabValueStatus.LOW)
        self.assertEqual(female_status, LabValueStatus.NORMAL)
        self.assertEqual((male_min, female_min), (13.0, 12.0))

    def test_unknown_gender_cannot_fall_through_to_female_range(self):
        hemoglobin = next(
            item for item in LOINC_KEMENKES_MASTER
            if item['loinc_code'] == '718-7'
        )
        with self.assertRaises(ValueError):
            evaluate_lab_value(hemoglobin, 12.0, 'unknown')

    def test_unreviewed_chronic_marker_thresholds_do_not_trigger_critical_alerts(self):
        for code, value in (("4548-4", 14.0), ("2093-3", 450.0), ("2571-8", 600.0), ("3084-1", 14.0)):
            entry = next(item for item in LOINC_KEMENKES_MASTER if item["loinc_code"] == code)
            with self.subTest(code=code):
                self.assertIsNone(entry["panic_min"])
                self.assertIsNone(entry["panic_max"])
                status, is_panic, _, _ = evaluate_lab_value(entry, value, "male")
                self.assertFalse(is_panic)
                self.assertIn(status, (LabValueStatus.HIGH, LabValueStatus.LOW))

    def test_api_rejects_missing_or_unrecognized_reference_gender(self):
        with self.assertRaises(ValidationError):
            LabScanTextRequest(raw_text='Hemoglobin 12')
        with self.assertRaises(ValidationError):
            LabScanTextRequest(raw_text='Hemoglobin 12', gender='unknown')
        with self.assertRaises(ValidationError):
            LabScanTextRequest(raw_text='Hemoglobin 12', gender='male')

    async def test_scan_text_returns_client_error_for_ambiguous_numeric_format(self):
        payload = LabScanTextRequest(
            raw_text="Kreatinin: 1,234 mg/dL", gender="female", patient_age_years=34
        )
        use_case = type("UseCase", (), {
            "execute": AsyncMock(side_effect=ValueError("Format angka ambigu")),
        })()
        with patch("app.presentation.api.v1.routers.lab_router.authorize_patient", new=AsyncMock()):
            with self.assertRaises(HTTPException) as raised:
                await scan_lab_text(
                    payload, authenticated_user="patient", access=object(), use_case=use_case
                )
        self.assertEqual(raised.exception.status_code, 422)
        self.assertIn("ambigu", raised.exception.detail)


if __name__ == '__main__':
    unittest.main()

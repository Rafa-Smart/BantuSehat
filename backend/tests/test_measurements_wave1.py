"""Validation tests for Wave 1 new early-detection measurement instruments."""

import pytest

from app.application.use_cases.manage_measurements import (
    MeasurementValidationError,
    validate_instrument_result,
)


def test_blood_pressure_log_validation():
    validate_instrument_result(
        "blood_pressure_log",
        "manual",
        {"systolic_mmhg": 135, "diastolic_mmhg": 85, "pulse_bpm": 72},
    )
    with pytest.raises(MeasurementValidationError):
        validate_instrument_result(
            "blood_pressure_log",
            "manual",
            {"systolic_mmhg": 80, "diastolic_mmhg": 90},
        )
    with pytest.raises(MeasurementValidationError):
        validate_instrument_result(
            "blood_pressure_log",
            "camera_ppg",
            {"systolic_mmhg": 120, "diastolic_mmhg": 80},
        )


def test_glucose_log_validation():
    validate_instrument_result(
        "glucose_log",
        "manual",
        {"context": "fasting", "glucose_mg_dl": 110},
    )
    validate_instrument_result(
        "glucose_log",
        "manual",
        {"context": "hba1c", "hba1c_pct": 6.5},
    )
    with pytest.raises(MeasurementValidationError):
        validate_instrument_result(
            "glucose_log",
            "manual",
            {"context": "fasting", "glucose_mg_dl": 999},
        )


def test_anthropometry_validation():
    validate_instrument_result(
        "anthropometry",
        "manual",
        {"weight_kg": 68, "height_cm": 170, "bmi": 23.5, "waist_cm": 88},
    )
    with pytest.raises(MeasurementValidationError):
        validate_instrument_result(
            "anthropometry",
            "manual",
            {"weight_kg": 68, "height_cm": 170, "bmi": 23.5, "waist_cm": 10},
        )

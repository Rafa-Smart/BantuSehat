"""Thin controller for typed device measurements separate from questionnaire screenings."""

from datetime import datetime
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field, field_validator

from app.presentation.rate_limiting import patient_rate_limit
from app.application.use_cases.manage_measurements import (
    ManageMeasurementsUseCase,
    MeasurementValidationError,
)
from app.core.errors import ThirdPartyServiceError
from app.domain.services.soap_answer_sheet import sanitize_answer_sheet
from app.domain.services.soap_interpretation import interpret_measurement, measurement_title
from app.presentation.dependencies import get_manage_measurements_use_case
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/measurements", tags=["Pengukuran Kesehatan"])


class MeasurementCreate(BaseModel):
    id: str | None = None
    instrument_id: Literal["heart_rate_ppg", "visual_acuity", "hand_tremor", "astigmatism", "color_vision", "hearing_screening", "digits_in_noise", "cognitive_screening", "contrast_sensitivity", "amsler_grid", "near_vision_jaeger", "duochrome_balance", "visual_field_screening", "spiral_drawing", "finger_tapping", "balance_romberg", "tinnitus_screening", "blood_pressure_log", "glucose_log", "anthropometry", "fetal_movement", "body_temperature", "spo2_log", "sleep_log"]
    source_type: Literal["camera_ppg", "manual", "tumbling_e_response", "accelerometer", "astigmatic_dial_response", "color_plate_response", "pure_tone_response", "digits_in_noise_response", "cognitive_task_response", "contrast_plate_response", "amsler_grid_response", "jaeger_response", "duochrome_response", "visual_field_response", "touch_spiral", "touch_tapping", "imu_balance", "tinnitus_matching"]
    measured_at: datetime
    protocol_version: str = Field(default="ppg-1", min_length=1, max_length=40)
    algorithm_version: str = Field(default="ppg-dart-1", min_length=1, max_length=40)
    quality_status: Literal["good", "fair", "manual", "indicative"]
    result: dict[str, Any]
    metadata: dict[str, Any] = Field(default_factory=dict)

    @field_validator("result")
    @classmethod
    def validate_result(cls, value: dict[str, Any]) -> dict[str, Any]:
        # Lembar jawaban (rincian butir) punya anggaran sendiri agar tidak mengurangi ringkasan hasil.
        summary = {k: v for k, v in value.items() if k != "answer_sheet"}
        if len(str(summary)) > 8000:
            raise ValueError("Ringkasan pengukuran terlalu besar.")
        if "answer_sheet" in value:
            value = {**summary, "answer_sheet": {"v": 1, "sections": sanitize_answer_sheet(value["answer_sheet"])}}
        return value

    @field_validator("metadata")
    @classmethod
    def validate_metadata(cls, value: dict[str, Any]) -> dict[str, Any]:
        if len(str(value)) > 3000:
            raise ValueError("Metadata pengukuran terlalu besar.")
        # Raw waveforms, images, and audio are deliberately not accepted here.
        allowed = {
            "device_model", "platform", "quality_score", "sample_count",
            "display_calibration_mm", "viewing_distance_cm", "protocol_note",
            "pixels_per_mm", "test_distance_mm", "mean_sample_hz", "sample_jitter_ratio",
            "optotype", "calibrated", "headphone_confirmed", "quiet_room_confirmed",
            "stereo_check", "stereo_check_passed", "gamma_corrected", "age_bracket",
            "education_level", "age_band", "reliability_grade", "false_positive_rate",
            "fixation_loss_rate", "gyro_sample_count", "hand_side", "posture",
            "plate_type", "seed", "calibration_source", "protocol_mode", "crowding_bars",
            "point_count", "open_samples", "closed_samples", "answered_items",
            "age_confirmed", "non_diagnostic",
        }
        return {key: item for key, item in value.items() if key in allowed}


class MeasurementRecord(MeasurementCreate):
    id: str
    user_id: str
    created_at: datetime | None = None
    interpretation: dict[str, str] | None = None


class MeasurementList(BaseModel):
    records: list[MeasurementRecord] = Field(default_factory=list)


def _with_interpretation(record: dict[str, Any]) -> dict[str, Any]:
    """Tambahkan arti hasil berbahasa awam agar web dan Android menampilkan penjelasan yang sama."""
    instrument = str(record.get("instrument_id") or "")
    result = record.get("result") if isinstance(record.get("result"), dict) else {}
    title = measurement_title(instrument)
    found = interpret_measurement(instrument, result, str(record.get("quality_status") or ""), title)
    return {**record, "interpretation": {"title": title, **found.as_dict()}}


@router.post(
    "",
    response_model=MeasurementRecord,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("measurement_write", per_minute=60, per_hour=300)),
    ],
)
async def save_measurement(
    payload: MeasurementCreate,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMeasurementsUseCase = Depends(get_manage_measurements_use_case),
):
    try:
        return await use_case.save(
            user_id=user_id,
            raw_id=payload.id,
            instrument_id=payload.instrument_id,
            source_type=payload.source_type,
            measured_at=payload.measured_at,
            protocol_version=payload.protocol_version,
            algorithm_version=payload.algorithm_version,
            quality_status=payload.quality_status,
            result=payload.result,
            metadata=payload.metadata,
        )
    except MeasurementValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("", response_model=MeasurementList)
async def list_measurements(
    instrument_id: Literal["heart_rate_ppg", "visual_acuity", "hand_tremor", "astigmatism", "color_vision", "hearing_screening", "digits_in_noise", "cognitive_screening", "contrast_sensitivity", "amsler_grid", "near_vision_jaeger", "duochrome_balance", "visual_field_screening", "spiral_drawing", "finger_tapping", "balance_romberg", "tinnitus_screening", "blood_pressure_log", "glucose_log", "anthropometry", "fetal_movement", "body_temperature", "spo2_log", "sleep_log"] | None = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMeasurementsUseCase = Depends(get_manage_measurements_use_case),
):
    try:
        records = await use_case.list_records(
            user_id=user_id,
            instrument_id=instrument_id,
            limit=limit,
            offset=offset,
        )
        return {"records": [_with_interpretation(r) for r in records]}
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/summary")
async def get_measurement_journey_summary(
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMeasurementsUseCase = Depends(get_manage_measurements_use_case),
):
    try:
        return await use_case.summarize_for_journey(user_id=user_id)
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.delete("/{record_id}")
async def delete_measurement(
    record_id: str,
    user_id: str = Depends(get_current_user_id),
    use_case: ManageMeasurementsUseCase = Depends(get_manage_measurements_use_case),
):
    try:
        return await use_case.delete(user_id=user_id, raw_record_id=record_id)
    except MeasurementValidationError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except ThirdPartyServiceError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc

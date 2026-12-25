import unittest
from datetime import datetime, timezone
from fastapi.testclient import TestClient

from app.presentation.dependencies import get_consume_patient_rate_limit_use_case
from app.main import app
from app.domain.repositories.base_measurement_repository import BaseMeasurementRepository
from app.application.use_cases.manage_measurements import ManageMeasurementsUseCase
from app.presentation.dependencies import get_manage_measurements_use_case
from app.presentation.patient_security import get_current_user_id
from app.presentation.patient_consent_security import require_patient_consent


class _AllowAllPatientRateLimit:
    """Pembatas palsu untuk tes: selalu mengizinkan, tanpa database."""

    async def execute(self, *args, **kwargs):
        return 0


class _InMemoryMeasurementRepo(BaseMeasurementRepository):
    def __init__(self) -> None:
        self.rows: dict[str, dict] = {}

    async def save_measurement(self, user_id: str, record_id: str, row: dict) -> dict:
        saved = {**row, "created_at": datetime.now(timezone.utc).isoformat()}
        self.rows[record_id] = saved
        return saved

    async def list_measurements(
        self,
        user_id: str,
        *,
        instrument_id: str | None = None,
        limit: int = 50,
        offset: int = 0,
    ) -> list[dict]:
        items = [r for r in self.rows.values() if r["user_id"] == user_id]
        if instrument_id:
            items = [r for r in items if r["instrument_id"] == instrument_id]
        items.sort(key=lambda r: r["measured_at"], reverse=True)
        return items[offset : offset + limit]

    async def delete_measurement(self, user_id: str, record_id: str) -> bool:
        existing = self.rows.get(record_id)
        if not existing or existing["user_id"] != user_id:
            return False
        del self.rows[record_id]
        return True


class MeasurementRouterTests(unittest.TestCase):
    def setUp(self) -> None:
        self.old_overrides = app.dependency_overrides.copy()
        self.repo = _InMemoryMeasurementRepo()
        uc = ManageMeasurementsUseCase(self.repo)
        app.dependency_overrides[get_manage_measurements_use_case] = lambda: uc
        app.dependency_overrides[get_current_user_id] = lambda: "00000000-0000-0000-0000-000000000099"
        app.dependency_overrides[require_patient_consent] = lambda: None
        app.dependency_overrides[get_consume_patient_rate_limit_use_case] = lambda: _AllowAllPatientRateLimit()
        self.client = TestClient(app)

    def tearDown(self) -> None:
        app.dependency_overrides.clear()
        app.dependency_overrides.update(self.old_overrides)

    def test_save_list_and_delete_astigmatism_measurement(self) -> None:
        payload = {
            "instrument_id": "astigmatism",
            "source_type": "astigmatic_dial_response",
            "measured_at": "2026-11-27T06:00:00Z",
            "protocol_version": "astigmatism-dial-0.1",
            "algorithm_version": "astigmatism-report-0.1",
            "quality_status": "indicative",
            "result": {
                "right_uniform": False,
                "right_darker_axes": [3, 9],
                "left_uniform": True,
                "left_darker_axes": [],
                "uses_corrective_lens": False,
            },
            "metadata": {"platform": "android"},
        }
        create_res = self.client.post("/api/v1/measurements", json=payload)
        self.assertEqual(create_res.status_code, 201)
        record_id = create_res.json()["id"]

        list_res = self.client.get("/api/v1/measurements?instrument_id=astigmatism")
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.json()["records"]), 1)

        del_res = self.client.delete(f"/api/v1/measurements/{record_id}")
        self.assertEqual(del_res.status_code, 200)
        self.assertTrue(del_res.json()["deleted"])

    def test_rejects_uniform_astigmatism_with_darker_axes(self) -> None:
        payload = {
            "instrument_id": "astigmatism",
            "source_type": "astigmatic_dial_response",
            "measured_at": "2026-11-27T06:00:00Z",
            "quality_status": "indicative",
            "result": {
                "right_uniform": True,
                "right_darker_axes": [12],
                "left_uniform": True,
                "left_darker_axes": [],
                "uses_corrective_lens": True,
            },
        }
        res = self.client.post("/api/v1/measurements", json=payload)
        self.assertEqual(res.status_code, 422)

    def _post(self, instrument_id: str, source_type: str, result: dict) -> int:
        return self.client.post("/api/v1/measurements", json={
            "instrument_id": instrument_id,
            "source_type": source_type,
            "measured_at": "2026-11-27T06:00:00Z",
            "quality_status": "indicative",
            "result": result,
        }).status_code

    def test_color_vision_validation(self) -> None:
        ok = {"plates_total": 10, "plates_correct": 8, "control_passed": True}
        self.assertEqual(self._post("color_vision", "color_plate_response", ok), 201)
        bad = {**ok, "plates_correct": 11}
        self.assertEqual(self._post("color_vision", "color_plate_response", bad), 422)
        self.assertEqual(self._post("color_vision", "manual", ok), 422)

    def test_hearing_validation_requires_uncalibrated_and_known_frequencies(self) -> None:
        ok = {"right_heard_hz": [500, 1000], "left_heard_hz": [], "calibrated": False}
        self.assertEqual(self._post("hearing_screening", "pure_tone_response", ok), 201)
        self.assertEqual(self._post("hearing_screening", "pure_tone_response", {**ok, "calibrated": True}), 422)
        self.assertEqual(self._post("hearing_screening", "pure_tone_response", {**ok, "right_heard_hz": [3000]}), 422)

    def test_cognitive_validation_per_task(self) -> None:
        reaction = {"task": "reaction", "median_ms": 320, "lapses": 1, "trials": 10}
        self.assertEqual(self._post("cognitive_screening", "cognitive_task_response", reaction), 201)
        recall = {"task": "recall", "words_total": 3, "words_recalled": 4}
        self.assertEqual(self._post("cognitive_screening", "cognitive_task_response", recall), 422)
        self.assertEqual(self._post("cognitive_screening", "cognitive_task_response", {"task": "x"}), 422)

    def test_journey_summary_returns_latest_per_instrument(self) -> None:
        self.assertEqual(
            self._post("color_vision", "color_plate_response", {"plates_total": 8, "plates_correct": 7, "control_passed": True}),
            201,
        )
        self.assertEqual(
            self._post("cognitive_screening", "cognitive_task_response", {"task": "recall", "words_total": 3, "words_recalled": 3}),
            201,
        )
        res = self.client.get("/api/v1/measurements/summary")
        self.assertEqual(res.status_code, 200)
        body = res.json()
        instruments = {item["instrument_id"] for item in body["summaries"]}
        self.assertEqual(instruments, {"color_vision", "cognitive_screening"})
        self.assertIn("perkiraan awal/non-diagnostik", body["disclaimer"])

    def test_v3_vision_motor_cognitive_and_tinnitus_validation(self) -> None:
        cases = [
            ("contrast_sensitivity", "contrast_plate_response", {"right_log_cs": 1.65, "left_log_cs": 1.50}),
            ("amsler_grid", "amsler_grid_response", {"right_normal": True, "left_normal": False, "left_distorted_cells": ["9,9"]}),
            ("near_vision_jaeger", "jaeger_response", {"right_best_j": 2, "left_best_j": 3}),
            ("duochrome_balance", "duochrome_response", {"right_preference": "equal", "left_preference": "red"}),
            ("visual_field_screening", "visual_field_response", {"right_missed": 0, "left_missed": 2}),
            ("spiral_drawing", "touch_spiral", {"mean_radial_error_px": 8.4, "duration_ms": 6200}),
            ("finger_tapping", "touch_tapping", {"right_taps": 48, "left_taps": 44}),
            ("balance_romberg", "imu_balance", {"eyes_open_rms": 0.12, "eyes_closed_rms": 0.24}),
            ("tinnitus_screening", "tinnitus_matching", {"has_tinnitus": True, "matched_hz": 4000, "thi_score": 18}),
            ("hearing_screening", "pure_tone_response", {"right_heard_hz": [250, 6000, 8000], "left_heard_hz": [500], "calibrated": False}),
            ("cognitive_screening", "cognitive_task_response", {"task": "tmt_b", "completion_ms": 14500, "errors": 1}),
            ("cognitive_screening", "cognitive_task_response", {"task": "stroop", "congruent_median_ms": 620, "incongruent_median_ms": 890, "accuracy_pct": 92}),
            ("cognitive_screening", "cognitive_task_response", {"task": "digit_span", "max_forward": 7, "max_backward": 5}),
            ("cognitive_screening", "cognitive_task_response", {"task": "sdmt", "correct_count": 32, "attempts": 35}),
        ]
        for inst, src, res in cases:
            self.assertEqual(self._post(inst, src, res), 201, msg=f"Failed {inst}: {res}")

        self.assertEqual(self._post("contrast_sensitivity", "contrast_plate_response", {"right_log_cs": -0.5, "left_log_cs": 1.0}), 422)
        self.assertEqual(self._post("duochrome_balance", "duochrome_response", {"right_preference": "blue", "left_preference": "equal"}), 422)
        self.assertEqual(self._post("cognitive_screening", "cognitive_task_response", {"task": "sdmt", "correct_count": 40, "attempts": 30}), 422)

    def test_health_log_instruments_accept_manual_source_only(self) -> None:
        bp = {"systolic_mmhg": 128, "diastolic_mmhg": 82, "band": "elevated"}
        self.assertEqual(self._post("blood_pressure_log", "manual", bp), 201)
        # Id and source names Flutter used to send; they must stay rejected.
        self.assertEqual(self._post("bp_log", "manual", bp), 422)
        self.assertEqual(self._post("blood_pressure_log", "manual_entry", bp), 422)
        self.assertEqual(self._post("glucose_log", "manual", {"context": "hba1c", "hba1c_pct": 6.1}), 201)
        self.assertEqual(self._post("glucose_log", "manual", {"context": "post_meal_2h", "glucose_mg_dl": 150}), 201)

    def test_fetal_movement_validation(self) -> None:
        ok = {"kick_count": 10, "duration_seconds": 3000, "status": "reached"}
        self.assertEqual(self._post("fetal_movement", "manual", ok), 201)
        self.assertEqual(
            self._post("fetal_movement", "manual", {"kick_count": 6, "duration_seconds": 7200, "status": "window_elapsed"}),
            201,
        )
        self.assertEqual(self._post("fetal_movement", "manual", {**ok, "status": "unknown"}), 422)
        self.assertEqual(self._post("fetal_movement", "manual", {**ok, "kick_count": -1}), 422)
        self.assertEqual(self._post("fetal_movement", "manual_entry", ok), 422)

    def test_v4_digits_in_noise_thi25_staircase_and_metadata_preservation(self) -> None:
        din_ok = {"srt_rel_db": -5.5, "trials": 12, "correct_triplets": 8, "calibrated": False}
        self.assertEqual(self._post("digits_in_noise", "digits_in_noise_response", din_ok), 201)
        self.assertEqual(self._post("digits_in_noise", "digits_in_noise_response", {**din_ok, "calibrated": True}), 422)
        self.assertEqual(self._post("digits_in_noise", "digits_in_noise_response", {**din_ok, "correct_triplets": 13}), 422)

        # THI-25 full score (0..100) and matched_hz up to 12000 Hz
        self.assertEqual(
            self._post("tinnitus_screening", "tinnitus_matching", {"has_tinnitus": True, "matched_hz": 10000, "thi_score": 68}),
            201,
        )
        self.assertEqual(
            self._post("tinnitus_screening", "tinnitus_matching", {"has_tinnitus": True, "thi_score": 104}),
            422,
        )

        # Visual acuity adaptive staircase >30 trials up to 60
        va_ok = {"right_correct": 34, "right_trials": 42, "left_correct": 31, "left_trials": 38}
        self.assertEqual(self._post("visual_acuity", "tumbling_e_response", va_ok), 201)

        # Metadata preservation for reliability, calibration, and demographics
        res = self.client.post("/api/v1/measurements", json={
            "instrument_id": "hearing_screening",
            "source_type": "pure_tone_response",
            "measured_at": "2026-11-27T07:00:00Z",
            "quality_status": "indicative",
            "result": {"right_heard_hz": [500, 1000, 2000], "left_heard_hz": [500, 1000], "calibrated": False, "false_positive_rate": 0.1},
            "metadata": {
                "platform": "android",
                "headphone_confirmed": True,
                "quiet_room_confirmed": True,
                "stereo_check_passed": True,
                "reliability_grade": "high",
                "false_positive_rate": 0.1,
                "raw_audio_blob": "should_be_stripped",
            },
        })
        self.assertEqual(res.status_code, 201)
        meta = res.json()["metadata"]
        self.assertEqual(meta.get("reliability_grade"), "high")
        self.assertTrue(meta.get("stereo_check_passed"))
        self.assertNotIn("raw_audio_blob", meta)

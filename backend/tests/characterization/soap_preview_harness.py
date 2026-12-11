"""Recording fakes and scenarios for characterizing GenerateSoapPreviewUseCase.execute.

Every repository and radar call is appended (with args and kwargs) to one shared
``calls`` list. Time and uuid4 are frozen so record numbers, timestamps and the
SHA-256 integrity hash are deterministic.
"""

import asyncio
import copy
import datetime as _dt
import logging
import sys
import uuid
from contextlib import ExitStack, contextmanager
from dataclasses import dataclass, field
from typing import Any, Dict, List, Optional
from unittest.mock import patch

from app.application.dtos.radar_dtos import HealthcareFacilityDTO, RadarQueryOutput
from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase

FROZEN_NOW = _dt.datetime(2026, 3, 15, 10, 30, 45)


class FrozenDatetime(_dt.datetime):
    @classmethod
    def now(cls, tz=None):
        if tz is None:
            return cls(2026, 3, 15, 10, 30, 45)
        return cls(2026, 3, 15, 10, 30, 45, tzinfo=_dt.timezone.utc).astimezone(tz)


def _uuid_sequence():
    counter = {"n": 0}

    def fake_uuid4():
        counter["n"] += 1
        return uuid.UUID(int=(0xABCDEF << 100) + counter["n"])

    return fake_uuid4


@contextmanager
def frozen_clock_and_uuid():
    """Freeze datetime.now in every app use-case module and make uuid4 sequential."""
    with ExitStack() as stack:
        for name, module in list(sys.modules.items()):
            if not name.startswith("app.application.use_cases") or module is None:
                continue
            if getattr(module, "datetime", None) is _dt.datetime:
                stack.enter_context(patch.object(module, "datetime", FrozenDatetime))
        stack.enter_context(patch("uuid.uuid4", _uuid_sequence()))
        yield


class _LogCapture(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.DEBUG)
        self.records: List[tuple] = []

    def emit(self, record):
        if record.name.startswith("asyncio"):
            return
        self.records.append((record.name, record.levelname, record.getMessage()))


@contextmanager
def captured_logs():
    handler = _LogCapture()
    root = logging.getLogger()
    previous = root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    try:
        yield handler.records
    finally:
        root.removeHandler(handler)
        root.setLevel(previous)


@dataclass
class Scenario:
    inp: GenerateSoapInput
    profile: Dict[str, Any] = field(default_factory=dict)
    consultation: Optional[Dict[str, Any]] = None
    screening: Optional[Dict[str, Any]] = None
    labs: Any = field(default_factory=list)
    skins: Any = field(default_factory=list)
    wounds: Any = field(default_factory=list)
    measurements: Any = field(default_factory=list)
    reminders: Any = field(default_factory=list)
    use_radar: bool = False
    radar_result: Any = None  # RadarQueryOutput or Exception instance


@dataclass
class RunResult:
    outcome: Any  # SoapPreviewDTO, or ("error", type name, message)
    calls: List[tuple]
    logs: List[tuple]


class FakeSoapRepo:
    def __init__(self, scenario: Scenario, calls: List[tuple]):
        self.s = copy.deepcopy(scenario)
        self.calls = calls

    def _rec(self, name, *args, **kwargs):
        self.calls.append((name, args, kwargs))

    async def get_patient_profile(self, *args, **kwargs):
        self._rec("repo.get_patient_profile", *args, **kwargs)
        return self.s.profile

    async def get_consultation_data(self, *args, **kwargs):
        self._rec("repo.get_consultation_data", *args, **kwargs)
        return self.s.consultation

    async def get_latest_screening_record(self, *args, **kwargs):
        self._rec("repo.get_latest_screening_record", *args, **kwargs)
        return self.s.screening

    async def get_patient_lab_records(self, *args, **kwargs):
        self._rec("repo.get_patient_lab_records", *args, **kwargs)
        return self.s.labs

    async def get_patient_skin_records(self, *args, **kwargs):
        self._rec("repo.get_patient_skin_records", *args, **kwargs)
        return self.s.skins

    async def get_patient_wound_records(self, *args, **kwargs):
        self._rec("repo.get_patient_wound_records", *args, **kwargs)
        return self.s.wounds

    async def get_patient_measurements(self, *args, **kwargs):
        self._rec("repo.get_patient_measurements", *args, **kwargs)
        return self.s.measurements

    async def get_patient_reminders(self, *args, **kwargs):
        self._rec("repo.get_patient_reminders", *args, **kwargs)
        return self.s.reminders

    async def save_soap_record(self, *args, **kwargs):
        self._rec("repo.save_soap_record", *args, **kwargs)


class FakeRadar:
    def __init__(self, result: Any, calls: List[tuple]):
        self.result = result
        self.calls = calls

    async def execute(self, *args, **kwargs):
        self.calls.append(("radar.execute", args, kwargs))
        if isinstance(self.result, BaseException):
            raise self.result
        return self.result


def run_preview(scenario: Scenario) -> RunResult:
    calls: List[tuple] = []
    radar = FakeRadar(scenario.radar_result, calls) if scenario.use_radar else None
    use_case = GenerateSoapPreviewUseCase(FakeSoapRepo(scenario, calls), radar)
    with captured_logs() as logs, frozen_clock_and_uuid():
        try:
            outcome = asyncio.run(use_case.execute(scenario.inp))
        except Exception as exc:  # noqa: BLE001 - characterized as data
            outcome = ("error", type(exc).__name__, str(exc))
    return RunResult(outcome=outcome, calls=calls, logs=list(logs))


# ---------------------------------------------------------------------------
# Scenario data
# ---------------------------------------------------------------------------

USER = "user-1"
CONS = "cons-1"


def facility(identifier, ftype, source, has_er=True, distance=1.2):
    return HealthcareFacilityDTO(
        id=identifier, name="Faskes " + identifier, type=ftype, is_24_hours=True,
        has_emergency_room=has_er, phone_number="021-" + identifier, address="Jl. " + identifier,
        city="Bandung", latitude=-6.9, longitude=107.6, distance_km=distance,
        estimated_duration_mins=5, google_maps_url="https://maps.example/" + identifier,
        emergency_phone_url=None, source=source,
    )


def radar_output(*facilities):
    return RadarQueryOutput(
        user_latitude=-6.9, user_longitude=107.6, radius_km=5.0,
        total_found=len(facilities), facilities=list(facilities), emergency_facility=None,
    )


FULL_PROFILE = {
    "full_name": "Siti Aminah", "birth_date": "1990-03-16", "gender": "female",
    "allergies": ["Penisilin"], "chronic_conditions": ["Asma"],
    "nik": "3201234567890001", "phone": "081234567890",
}

FULL_CONSULTATION = {
    "chief_complaint": "Demam tinggi", "urgency": "yellow", "is_emergency": False,
    "cited_sources": ["PPK IDI 2017", "WHO 2023"],
    "patient_messages": ["  Demam 3 hari ", "   ", "Pusing dan mual"],
    "duration_days": 3, "pain_scale": 6,
}

FULL_SCREENING = {
    "module_title": "Skrining DBD", "risk_level": "high", "score": 7,
    "summary": " Risiko DBD tinggi. ", "red_flags": ["Perdarahan gusi", "Muntah terus"],
    "title": "Skrining Demam Berdarah",
}

LABS_SELECTED = [
    {"id": "lab-1", "user_id": USER, "consultation_id": "other", "test_name": " Hemoglobin ",
     "loinc_code": " 718-7 ", "extracted_value": 13.5, "unit": " g/dL ", "status": "normal",
     "ref_min": 12, "ref_max": 16},
    {"id": "lab-2", "user_id": USER, "consultation_id": None, "test_name": "Trombosit",
     "loinc_code": None, "extracted_value": 90, "unit": "10^3/uL", "status": "low",
     "ref_min": None, "ref_max": None},
    {"id": "lab-3", "user_id": USER, "test_name": "Glukosa", "loinc_code": "  ",
     "extracted_value": 250.0, "unit": "mg/dL", "status": "panic", "ref_min": 70.0, "ref_max": 140.0},
]

SKINS = [
    {"id": "skin-1", "user_id": USER, "consultation_id": CONS, "predicted_class": " Nevus ",
     "risk_level": "moderate", "confidence": 1, "abcde_score": None},
    {"id": "skin-2", "user_id": USER, "consultation_id": CONS, "predicted_class": "Ignored",
     "risk_level": "high", "confidence": 0.5},
]

WOUNDS = [
    {"id": "wound-1", "user_id": USER, "consultation_id": CONS, "wound_type": " Luka lecet ",
     "infection_signs": False, "tetanus_risk": "rendah", "emergency_level": "non_urgent",
     "clinical_summary": "Luka ringan di lutut.",
     "first_aid_steps": [
         {"title": " Bersihkan ", "instruction": " Cuci air mengalir ", "warning": " Jangan pakai alkohol "},
         {"title": "Tutup", "instruction": "Pakai kasa steril", "warning": "  "},
         {"title": "Pantau", "instruction": "Lihat tanda infeksi", "warning": None},
     ]},
]

ALL_MEASUREMENTS = [
    "not-a-dict",
    {"instrument_id": "heart_rate_ppg", "result": "not-a-dict"},
    {"instrument_id": "heart_rate_ppg", "result": {"bpm": None}},
    {"instrument_id": "heart_rate_ppg", "result": {"bpm": 72}, "quality_status": None},
    {"instrument_id": "heart_rate_ppg", "result": {"bpm": 99}, "quality_status": "baik"},
    {"instrument_id": "visual_acuity", "result": {"right_snellen": "6/6", "left_snellen": None}},
    {"instrument_id": "hand_tremor", "result": {"rms_acceleration_m_s2": 0.12}},
    {"instrument_id": "astigmatism", "result": {"right_uniform": True, "left_darker_axes": [3, 9]}},
    {"instrument_id": "color_vision", "result": {"screen_outcome": "normal", "correct_count": 10, "total_plates": 12}},
    {"instrument_id": "contrast_sensitivity", "result": {"right_log_cs": 1.65}},
    {"instrument_id": "amsler_grid", "result": {"right_marked_cells": 2}},
    {"instrument_id": "near_vision_jaeger", "result": {"right_best_j": 2, "left_best_j": None}},
    {"instrument_id": "duochrome_balance", "result": {"right_preference": "merah"}},
    {"instrument_id": "visual_field_screening", "result": {"hits": 20, "total_trials": 24, "misses": 4}},
    {"instrument_id": "hearing_screening", "result": {"right_heard_hz": [250, 500, 1000], "left_heard_hz": None}},
    {"instrument_id": "digits_in_noise", "result": {"indicative_score_0_100": 80, "srt_rel_db": -9.5, "band": "normal"}},
    {"instrument_id": "tinnitus_screening", "result": {"has_tinnitus": True, "thi_score": 36, "thi_grade": 2, "matched_hz": 4000}},
    {"instrument_id": "cognitive_screening", "result": {"task": "reaction", "median_ms": 310, "lapses": 1}},
    {"instrument_id": "cognitive_screening", "result": {"task": "reaction", "median_ms": 999}},
    {"instrument_id": "cognitive_screening", "result": {"task": "recall", "words_recalled": 4}},
    {"instrument_id": "cognitive_screening", "result": {"task": "trail", "completion_ms": 42000, "errors": 0}},
    {"instrument_id": "cognitive_screening", "result": {"task": "tmt_b", "completion_ms": 80000}},
    {"instrument_id": "cognitive_screening", "result": {"task": "stroop", "accuracy_pct": 95, "interference_ms": 120}},
    {"instrument_id": "cognitive_screening", "result": {"task": "digit_span", "max_forward": 7, "max_backward": 5}},
    {"instrument_id": "cognitive_screening", "result": {"task": "sdmt", "correct_count": 50, "accuracy_pct": 98}},
    {"instrument_id": "cognitive_screening", "result": {"task": "clock_drawing", "rubric_score": 4, "quadrant_coverage": 4}},
    {"instrument_id": "cognitive_screening", "result": {"task": "go_nogo"}},
    {"instrument_id": "cognitive_screening", "result": {"task": None}},
    {"instrument_id": "spiral_drawing", "result": {"hand_side": "kanan", "mean_radial_error_px": 4.2, "dominant_tremor_hz": 5}},
    {"instrument_id": "finger_tapping", "result": {"hand_side": "kiri", "total_taps": 50, "taps_per_second": 5.0}},
    {"instrument_id": "balance_romberg", "result": {"romberg_sway_ratio": 1.4}},
    {"instrument_id": "blood_pressure_log", "result": {"systolic_mmhg": 145, "diastolic_mmhg": 92}},
    {"instrument_id": "glucose_log", "result": {"context": "hba1c", "hba1c_pct": 7.1}},
    {"instrument_id": "anthropometry", "result": {"bmi": 27.3, "waist_cm": 92}},
    {"instrument_id": "unknown_tool", "result": {"x": 1}},
    {"instrument_id": ["unhashable"], "result": {"x": 1}},
    {"instrument_id": "visual_acuity", "result": {"right_snellen": "6/60"}},
]

ALT_MEASUREMENTS = [
    {"instrument_id": "visual_acuity", "result": {"right_correct": 4, "right_trials": 5}},
    {"instrument_id": "astigmatism", "result": {"right_darker_axes": [], "left_uniform": True}},
    {"instrument_id": "near_vision_jaeger", "result": {"left_best_j": 5}},
    {"instrument_id": "tinnitus_screening", "result": {"has_tinnitus": False}},
    {"instrument_id": "glucose_log", "result": {"glucose_mg_dl": 180, "context": "puasa"}},
    {"instrument_id": "glucose_log", "result": {"glucose_mg_dl": 1}},
    {"instrument_id": "anthropometry", "result": {"bmi": 22.0, "waist_cm": None}},
    {"instrument_id": "amsler_grid", "result": {}},
    {"instrument_id": "hearing_screening", "result": {}},
    {"instrument_id": "cognitive_screening", "result": {}},
    {"instrument_id": "hand_tremor", "result": {"dominant_frequency_hz": 6}},
]

REMINDERS = [
    {"title": " Minum Metformin ", "times": ["08:00", None, "", "20:00"]},
    {"title": "Ganti perban", "times": "08:00"},
    {"title": "   ", "times": ["07:00"]},
    {"title": None},
    {"title": "Kontrol", "times": []},
]


def full_scenario(**overrides) -> Scenario:
    base = dict(
        inp=GenerateSoapInput(
            user_id=USER, consultation_id=CONS, patient_latitude=-6.9, patient_longitude=107.6,
            require_clinical_data=True, manual_note="  Sudah minum parasetamol\nbaris dua  ",
            lab_record_ids=["lab-1", "lab-2", "lab-3"],
        ),
        profile=FULL_PROFILE, consultation=FULL_CONSULTATION, screening=FULL_SCREENING,
        labs=LABS_SELECTED, skins=SKINS, wounds=WOUNDS, measurements=ALL_MEASUREMENTS,
        reminders=REMINDERS, use_radar=True,
        radar_result=radar_output(
            facility("apotek", "pharmacy", "Terverifikasi Kemenkes; SatuSehat"),
            facility("rs", "hospital", "Terverifikasi Kemenkes; SatuSehat", distance=2.4),
            facility("pkm", "puskesmas", "OSM"),
        ),
    )
    base.update(overrides)
    return Scenario(**base)


def _inp(**kwargs) -> GenerateSoapInput:
    return GenerateSoapInput(user_id=USER, **kwargs)


def _lab(**overrides):
    row = {"id": "lab-x", "user_id": USER, "consultation_id": CONS, "test_name": "Hb",
           "loinc_code": "718-7", "extracted_value": 13.0, "unit": "g/dL", "status": "normal",
           "ref_min": 12, "ref_max": 16}
    row.update(overrides)
    return row


def _skin(**overrides):
    row = {"id": "skin-x", "user_id": USER, "consultation_id": CONS, "predicted_class": "Nevus",
           "risk_level": "low", "confidence": 0.9}
    row.update(overrides)
    return row


def _wound(**overrides):
    row = {"id": "wound-x", "user_id": USER, "consultation_id": CONS, "wound_type": "Lecet",
           "infection_signs": True, "first_aid_steps": []}
    row.update(overrides)
    return row


SCENARIOS: Dict[str, Scenario] = {
    # --- complete data, every phase populated ---
    "full_data": full_scenario(),
    "full_data_birthday_today_er_unverified": full_scenario(
        profile={**FULL_PROFILE, "birth_date": "1990-03-15"},
        radar_result=radar_output(facility("rs2", "hospital", "OSM; komunitas")),
    ),
    # --- Review Focus 4: no consultation, no location, no lab ---
    "no_consultation_location_or_lab": Scenario(inp=_inp()),
    "no_consultation_radar_present_but_no_location": Scenario(
        inp=_inp(patient_latitude=-6.9), use_radar=True, radar_result=radar_output(),
    ),
    # --- require_clinical_data=True without any clinical data ---
    "require_clinical_data_without_data": Scenario(
        inp=_inp(require_clinical_data=True), profile=FULL_PROFILE,
        reminders=REMINDERS,
    ),
    "require_clinical_data_consultation_missing": Scenario(
        inp=_inp(consultation_id=CONS, require_clinical_data=True, manual_note="   "),
    ),
    "require_clinical_data_satisfied_by_manual_note": Scenario(
        inp=_inp(require_clinical_data=True, manual_note="Batuk kering\nsejak kemarin"),
    ),
    "require_clinical_data_satisfied_by_measurement": Scenario(
        inp=_inp(require_clinical_data=True), measurements=ALT_MEASUREMENTS,
    ),
    # --- radar failures must not fail the preview ---
    "radar_repository_error_is_non_blocking": full_scenario(radar_result=ConnectionError("radar down")),
    "radar_timeout_is_non_blocking": full_scenario(radar_result=asyncio.TimeoutError()),
    "radar_only_pharmacies": full_scenario(
        radar_result=radar_output(facility("apotek", "pharmacy", "Terverifikasi Kemenkes;")),
    ),
    "radar_hospital_without_er": full_scenario(
        radar_result=radar_output(facility("rs3", "hospital", "Terverifikasi Kemenkes; x", has_er=None)),
    ),
    "radar_runtime_error_is_non_blocking": full_scenario(radar_result=RuntimeError("bug di radar")),
    "radar_malformed_result_is_non_blocking": full_scenario(radar_result="bukan RadarQueryOutput"),
    "radar_facility_without_source_is_non_blocking": full_scenario(
        radar_result=radar_output(facility("rs4", "hospital", None)),
    ),
    "radar_longitude_without_latitude": full_scenario(
        inp=GenerateSoapInput(user_id=USER, patient_longitude=107.6),
    ),
    "radar_location_without_radar_use_case": full_scenario(use_radar=False),
    "require_clinical_data_without_data_radar_not_called": Scenario(
        inp=_inp(require_clinical_data=True, patient_latitude=-6.9, patient_longitude=107.6),
        use_radar=True, radar_result=radar_output(facility("rs", "hospital", "OSM")),
    ),
    # --- subjective branches ---
    "screening_only_emergency": Scenario(
        inp=_inp(), profile={"full_name": "", "birth_date": "bukan-tanggal", "gender": ""},
        screening={**FULL_SCREENING, "risk_level": "emergency", "red_flags": [], "title": None},
    ),
    "screening_without_titles_and_summary": Scenario(
        inp=_inp(manual_note="Catatan saja"),
        screening={"module_title": None, "title": "", "risk_level": "low", "score": 1, "summary": ""},
    ),
    "consultation_none_then_screening": Scenario(
        inp=_inp(consultation_id=CONS), screening=FULL_SCREENING,
    ),
    "consultation_sparse_values": Scenario(
        inp=_inp(consultation_id=CONS),
        consultation={"chief_complaint": "", "urgency": None, "cited_sources": ["ok", 3],
                      "duration_days": True, "pain_scale": 11},
    ),
    "consultation_out_of_range_numbers": Scenario(
        inp=_inp(consultation_id=CONS),
        consultation={"chief_complaint": "Batuk", "patient_messages": [], "is_emergency": True,
                      "cited_sources": "PPK", "duration_days": 366, "pain_scale": -1},
        screening=FULL_SCREENING,
    ),
    "consultation_numbers_float_and_zero": Scenario(
        inp=_inp(consultation_id=CONS, manual_note="x" * 2500),
        consultation={"chief_complaint": "Nyeri", "patient_messages": ["a" * 7990],
                      "duration_days": 2.0, "pain_scale": 0, "urgency": "red"},
        screening=FULL_SCREENING,
    ),
    "consultation_complaint_only_becomes_history": Scenario(
        inp=_inp(consultation_id=CONS),
        consultation={"chief_complaint": "Batuk", "patient_messages": [], "duration_days": 0, "pain_scale": 10},
    ),
    "consultation_invalid_messages_not_list": Scenario(
        inp=_inp(consultation_id=CONS), consultation={"patient_messages": "teks"},
    ),
    "consultation_invalid_messages_item": Scenario(
        inp=_inp(consultation_id=CONS), consultation={"patient_messages": ["ok", None]},
    ),
    # --- objective: labs ---
    "lab_consultation_scoped_default_query": Scenario(
        inp=_inp(consultation_id=CONS), consultation=None,
        labs=[_lab(ref_min=None, ref_max=None, loinc_code=None)],
    ),
    "lab_invalid_status": Scenario(inp=_inp(), labs=[_lab(status="weird")]),
    "lab_status_none": Scenario(inp=_inp(), labs=[_lab(status=None)]),
    "lab_missing_test_name": Scenario(inp=_inp(), labs=[_lab(test_name="  ")]),
    "lab_unit_not_str": Scenario(inp=_inp(), labs=[_lab(unit=5)]),
    "lab_loinc_not_str": Scenario(inp=_inp(), labs=[_lab(loinc_code=718)]),
    "lab_value_bool": Scenario(inp=_inp(), labs=[_lab(extracted_value=True)]),
    "lab_value_nan": Scenario(inp=_inp(), labs=[_lab(extracted_value=float("nan"))]),
    "lab_half_range": Scenario(inp=_inp(), labs=[_lab(ref_max=None)]),
    "lab_range_inverted": Scenario(inp=_inp(), labs=[_lab(ref_min=20, ref_max=10)]),
    "lab_range_not_number": Scenario(inp=_inp(), labs=[_lab(ref_min="1", ref_max=10)]),
    "lab_range_max_inf": Scenario(inp=_inp(), labs=[_lab(ref_max=float("inf"))]),
    "lab_records_not_list": Scenario(inp=_inp(), labs={"id": "lab-x"}),
    "lab_records_item_not_dict": Scenario(inp=_inp(), labs=["lab-x"]),
    "lab_wrong_owner": Scenario(inp=_inp(), labs=[_lab(user_id="attacker")]),
    "lab_wrong_consultation": Scenario(inp=_inp(consultation_id=CONS), labs=[_lab(consultation_id="other")]),
    "lab_selected_ids_mismatch": Scenario(inp=_inp(lab_record_ids=["lab-x", "lab-y"]), labs=[_lab()]),
    # --- objective: skin and wound ---
    "skin_selected_ids": Scenario(
        inp=_inp(consultation_id=CONS, skin_record_ids=["skin-x"]),
        skins=[_skin(consultation_id="elsewhere", abcde_score="A1B0C1D0E0")],
    ),
    "skin_invalid_risk": Scenario(inp=_inp(), skins=[_skin(risk_level="extreme")]),
    "skin_class_blank": Scenario(inp=_inp(), skins=[_skin(predicted_class=" ")]),
    "skin_class_missing": Scenario(inp=_inp(), skins=[_skin(predicted_class=None)]),
    "skin_confidence_bool": Scenario(inp=_inp(), skins=[_skin(confidence=True)]),
    "skin_confidence_str": Scenario(inp=_inp(), skins=[_skin(confidence="0.5")]),
    "skin_confidence_inf": Scenario(inp=_inp(), skins=[_skin(confidence=float("inf"))]),
    "skin_confidence_above_one": Scenario(inp=_inp(), skins=[_skin(confidence=1.5)]),
    "skin_wrong_owner": Scenario(inp=_inp(), skins=[_skin(user_id="x")]),
    "skin_selected_mismatch": Scenario(inp=_inp(skin_record_ids=["nope"]), skins=[_skin()]),
    "wound_selected_ids_no_steps_key": Scenario(
        inp=_inp(wound_record_ids=["wound-x"]),
        wounds=[{"id": "wound-x", "user_id": USER, "wound_type": "Bakar", "infection_signs": True}],
        reminders=REMINDERS,
    ),
    "wound_type_blank": Scenario(inp=_inp(), wounds=[_wound(wound_type=" ")]),
    "wound_type_missing": Scenario(inp=_inp(), wounds=[_wound(wound_type=None)]),
    "wound_infection_not_bool": Scenario(inp=_inp(), wounds=[_wound(infection_signs="ya")]),
    "wound_steps_not_list": Scenario(inp=_inp(), wounds=[_wound(first_aid_steps="cuci")]),
    "wound_step_not_dict": Scenario(inp=_inp(), wounds=[_wound(first_aid_steps=["cuci"])]),
    "wound_step_title_blank": Scenario(
        inp=_inp(), wounds=[_wound(first_aid_steps=[{"title": " ", "instruction": "x"}])]),
    "wound_step_instruction_missing": Scenario(
        inp=_inp(), wounds=[_wound(first_aid_steps=[{"title": "a"}])]),
    "wound_step_instruction_blank": Scenario(
        inp=_inp(), wounds=[_wound(first_aid_steps=[{"title": "a", "instruction": "  "}])]),
    "wound_step_warning_not_str": Scenario(
        inp=_inp(), wounds=[_wound(first_aid_steps=[{"title": "a", "instruction": "b", "warning": 1}])]),
    "wound_wrong_consultation": Scenario(inp=_inp(consultation_id=CONS), wounds=[_wound(consultation_id=None)]),
    "wound_selected_mismatch": Scenario(inp=_inp(wound_record_ids=["a"]), wounds=[]),
    # --- measurement summary branches ---
    "measurements_alternate_branches": Scenario(inp=_inp(), measurements=ALT_MEASUREMENTS),
    "measurements_not_a_list": Scenario(inp=_inp(), measurements={"instrument_id": "glucose_log"}),
}

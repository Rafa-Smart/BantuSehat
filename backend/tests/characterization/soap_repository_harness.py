"""Scenarios for characterizing SupabaseSoapRepository (Task 7).

A recording fake PostgREST client and a recording fake encryptor capture every
collaborator call; outcomes are plain data (return value or exception type, message and
cause), plus warning logs and the ids left in the in-memory record cache.
"""

import asyncio
import copy
import datetime as dt
import json
import logging
import uuid
from dataclasses import replace
from types import SimpleNamespace
from typing import Any, Dict

from app.core.encryption import EncryptionError
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.soap_record import SoapMedicalRecord
from app.domain.services.soap_integrity import calculate_soap_integrity_hash, to_jsonable
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository
from soap_fixtures import full_record, minimal_record

LOGGER = "healty.supabase_soap_repo"


class FakeSupabase:
    """get/post/patch return queued per-table results (value, or exception to raise)."""

    def __init__(self, calls, gets=None, post=None, patch=None, is_configured=True):
        self.calls = calls
        self.gets = {k: list(v) if isinstance(v, list) and v and isinstance(v[0], tuple) else v
                     for k, v in (gets or {}).items()}
        self.post_result, self.patch_result = post, patch
        self.is_configured = is_configured

    async def get(self, table, params):
        self.calls.append(("get", table, dict(params)))
        result = self.gets.get(table, [])
        if isinstance(result, BaseException):
            raise result
        return copy.deepcopy(result)

    async def post(self, table, body):
        self.calls.append(("post", table, copy.deepcopy(body)))
        if isinstance(self.post_result, BaseException):
            raise self.post_result
        return self.post_result

    async def patch(self, table, params, body):
        self.calls.append(("patch", table, dict(params), copy.deepcopy(body)))
        if isinstance(self.patch_result, BaseException):
            raise self.patch_result
        return self.patch_result


class FakeEncryptor:
    def __init__(self, calls, configured=True, fail_encrypt=False, fail_decrypt=False, decrypt_returns=None):
        self.calls, self.is_configured = calls, configured
        self.decrypt_returns = decrypt_returns
        self.fail_encrypt, self.fail_decrypt = fail_encrypt, fail_decrypt

    def encrypt_json(self, payload, aad=""):
        self.calls.append(("encrypt_json", aad))
        if self.fail_encrypt:
            raise EncryptionError("boom")
        return "enc:" + json.dumps(payload, sort_keys=True, default=str)

    def decrypt_json(self, token, aad=""):
        self.calls.append(("decrypt_json", token[:8], aad))
        if self.fail_decrypt:
            raise EncryptionError("boom")
        if self.decrypt_returns is not None:
            return self.decrypt_returns
        return json.loads(token[4:])


def signed(record: SoapMedicalRecord) -> SoapMedicalRecord:
    return replace(record, integrity_hash_sha256=calculate_soap_integrity_hash(record))


def row_for(record, payload=None, **overrides):
    row = {
        "id": record.id, "user_id": record.user_id, "consultation_id": record.consultation_id,
        "record_number": record.record_number,
        "record_payload": to_jsonable(record) if payload is None else payload,
        "integrity_hash_sha256": record.integrity_hash_sha256,
        "verification_url": record.verification_url, "created_at": "2026-03-15",
    }
    row.update(overrides)
    return row


FULL = signed(full_record())
MIN = signed(minimal_record())


def consultation_row(**overrides):
    row = {"id": "c-1", "user_id": "u-1", "chief_complaint": "Batuk", "urgency": "green",
           "is_emergency": False, "duration_days": 3, "pain_scale": 2, "cited_sources": ["a"]}
    row.update(overrides)
    return row


def screening_row(**overrides):
    row = {"id": "sc-1", "user_id": "u-1", "module_title": "Diabetes", "risk_level": "low", "score": 3,
           "title": "T", "summary": "S", "answers": {}, "triggered_rules": [], "red_flags": []}
    row.update(overrides)
    return row


def msgs(n, sender="user", text="Halo <dunia>"):
    return [{"message_text": f"{text} {i}", "sender": sender, "created_at": f"2026-01-01T00:00:{i:02d}"} for i in range(n)]


# ---- scenario table: name -> (setup kwargs for FakeSupabase | None for no client, enc kwargs | None, coroutine factory)
S: Dict[str, tuple] = {}


def add(name, factory, gets=None, post=None, patch=None, client=True, enc=None, configured=True, local=None):
    S[name] = dict(factory=factory, gets=gets, post=post, patch=patch, client=client, enc=enc,
                   configured=configured, local=local)


# read helper
add("read_unconfigured", lambda r: r.get_patient_lab_records("u-1"), client=True, configured=False)
add("read_get_raises", lambda r: r.get_patient_lab_records("u-1"), gets={"lab_records": RuntimeError("down")})
add("read_not_list", lambda r: r.get_patient_lab_records("u-1"), gets={"lab_records": {"a": 1}})
add("read_non_dict_row", lambda r: r.get_patient_lab_records("u-1"), gets={"lab_records": [{"a": 1}, "x"]})
# profile
add("profile_no_client", lambda r: r.get_patient_profile("u-1"), client=False)
add("profile_empty", lambda r: r.get_patient_profile("u-1"), gets={"profiles": []})
add("profile_row", lambda r: r.get_patient_profile("u-1"), gets={"profiles": [{
    "id": "u-1", "full_name": "Budi", "birth_date": "1984-05-06", "gender": "male",
    "allergies": ["Penisilin"], "chronic_conditions": ["Asma"], "emergency_contact": "Ibu 0812"}]})
add("profile_bad_birth_date", lambda r: r.get_patient_profile("u-1"), gets={"profiles": [{
    "id": "u-1", "full_name": "Budi", "birth_date": "31-12-1984", "gender": "male"}]})
# consultation full
add("cfull_no_client", lambda r: r.get_consultation_full_data("u-1", "c-1"), client=False)
add("cfull_no_rows", lambda r: r.get_consultation_full_data("u-1", "c-1"), gets={"consultations": []})
add("cfull_ok", lambda r: r.get_consultation_full_data("u-1", "c-1"), gets={
    "consultations": [consultation_row()],
    "consultation_messages": msgs(2) + [
        {"message_text": "  Jawaban AI  ", "sender": "AI", "created_at": "t"},
        {"message_text": "   ", "sender": "user"}, {"message_text": 5, "sender": "user"},
        {"message_text": "x" * 2500, "sender": None},
        {"message_text": "Dari USER", "sender": "USER"},
    ]})
add("cfull_truncated", lambda r: r.get_consultation_full_data("u-1", "c-1"), gets={
    "consultations": [consultation_row()], "consultation_messages": msgs(100)})
for label, over in {
    "wrong_id": {"id": "other"}, "wrong_user": {"user_id": "other"}, "blank_complaint": {"chief_complaint": "  "},
    "complaint_type": {"chief_complaint": 5}, "bad_urgency": {"urgency": "purple"}, "urgency_type": {"urgency": 1},
    "emergency_type": {"is_emergency": "no"}, "duration_range": {"duration_days": 400}, "duration_bool": {"duration_days": True},
    "pain_range": {"pain_scale": 11}, "cited_type": {"cited_sources": "a"}, "cited_item": {"cited_sources": [1]},
    "nulls_ok": {"duration_days": None, "pain_scale": None, "cited_sources": []},
}.items():
    add(f"cfull_row_{label}", lambda r: r.get_consultation_full_data("u-1", "c-1"),
        gets={"consultations": [consultation_row(**over)], "consultation_messages": []})
# consultation data
add("cdata_no_client", lambda r: r.get_consultation_data("u-1", "c-1"), client=False)
add("cdata_no_rows", lambda r: r.get_consultation_data("u-1", "c-1"), gets={"consultations": []})
add("cdata_ok", lambda r: r.get_consultation_data("u-1", "c-1"), gets={
    "consultations": [consultation_row()], "consultation_messages": msgs(2) + [{"message_text": " " + "y" * 1500, "sender": "user"}]})
add("cdata_bad_sender", lambda r: r.get_consultation_data("u-1", "c-1"), gets={
    "consultations": [consultation_row()], "consultation_messages": [{"message_text": "a", "sender": "ai"}]})
add("cdata_blank_message", lambda r: r.get_consultation_data("u-1", "c-1"), gets={
    "consultations": [consultation_row()], "consultation_messages": [{"message_text": " ", "sender": "user"}]})
add("cdata_bad_row", lambda r: r.get_consultation_data("u-1", "c-1"), gets={"consultations": [consultation_row(urgency="x")]})
# lab / skin / wound
for kind, fn in (("lab", "get_patient_lab_records"), ("skin", "get_patient_skin_records"), ("wound", "get_patient_wound_records")):
    table = f"{kind}_records"
    add(f"{kind}_no_client", (lambda fn: lambda r: getattr(r, fn)("u-1"))(fn), client=False)
    add(f"{kind}_plain", (lambda fn: lambda r: getattr(r, fn)("u-1"))(fn), gets={table: [{"id": "1"}]})
    add(f"{kind}_consultation", (lambda fn: lambda r: getattr(r, fn)("u-1", consultation_id="c-1"))(fn), gets={table: [{"id": "1"}]})
    add(f"{kind}_ids", (lambda fn: lambda r: getattr(r, fn)("u-1", consultation_id="c-1", record_ids=["a", "b"]))(fn), gets={table: [{"id": "1"}]})
    add(f"{kind}_empty_ids", (lambda fn: lambda r: getattr(r, fn)("u-1", consultation_id="c-1", record_ids=[]))(fn), gets={table: []})
# screening
add("screen_latest_no_client", lambda r: r.get_latest_screening_record("u-1"), client=False)
add("screen_latest_none", lambda r: r.get_latest_screening_record("u-1"), gets={"patient_screening_records": []})
add("screen_latest_ok", lambda r: r.get_latest_screening_record("u-1"), gets={"patient_screening_records": [screening_row()]})
add("screen_byid_no_client", lambda r: r.get_screening_record_by_id("u-1", "sc-1"), client=False)
add("screen_byid_none", lambda r: r.get_screening_record_by_id("u-1", "sc-1"), gets={"patient_screening_records": []})
add("screen_byid_ok", lambda r: r.get_screening_record_by_id("u-1", "sc-1"), gets={"patient_screening_records": [screening_row()]})
for label, over in {
    "wrong_user": {"user_id": "x"}, "id_type": {"id": 1}, "module_type": {"module_title": None},
    "risk_value": {"risk_level": "severe"}, "risk_type": {"risk_level": 1}, "score_bool": {"score": True},
    "title_type": {"title": 1}, "summary_type": {"summary": 1}, "answers_type": {"answers": []},
    "rules_type": {"triggered_rules": {}}, "flags_type": {"red_flags": "x"}, "emergency_ok": {"risk_level": "emergency"},
}.items():
    add(f"screen_row_{label}", lambda r: r.get_latest_screening_record("u-1"), gets={"patient_screening_records": [screening_row(**over)]})
# measurements / reminders
add("meas_no_client", lambda r: r.get_patient_measurements("u-1"), client=False)
add("meas_ok", lambda r: r.get_patient_measurements("u-1", limit=5), gets={"patient_measurement_records": [{"id": "m"}]})
add("meas_ids_no_client", lambda r: r.get_measurements_by_ids("u-1", ["a"]), client=False)
add("meas_ids_empty", lambda r: r.get_measurements_by_ids("u-1", []), gets={"patient_measurement_records": [{"id": "m"}]})
add("meas_ids_ok", lambda r: r.get_measurements_by_ids("u-1", ["a", "b"]), gets={"patient_measurement_records": [{"id": "m"}]})
add("rem_no_client", lambda r: r.get_patient_reminders("u-1"), client=False)
add("rem_ok", lambda r: r.get_patient_reminders("u-1", limit=3), gets={"patient_reminders": [{"id": "r"}]})

# save / update
add("save_no_client", lambda r: r.save_soap_record(FULL), client=False)
add("save_ok_plain", lambda r: r.save_soap_record(FULL), post=[{"id": "soap-1"}])
add("save_ok_encrypted", lambda r: r.save_soap_record(FULL), post=[{"id": "soap-1"}], enc={})
add("save_ok_encryptor_unconfigured", lambda r: r.save_soap_record(MIN), post=[{"id": "soap-min"}], enc={"configured": False})
add("save_encrypt_fails", lambda r: r.save_soap_record(FULL), post=[{"id": "soap-1"}], enc={"fail_encrypt": True})
add("save_rows_mismatch", lambda r: r.save_soap_record(FULL), post=[{"id": "other"}])
add("save_rows_not_list", lambda r: r.save_soap_record(FULL), post={"id": "soap-1"})
add("save_third_party", lambda r: r.save_soap_record(FULL), post=ThirdPartyServiceError("direct"))
add("save_generic_error", lambda r: r.save_soap_record(FULL), post=RuntimeError("net"))
add("update_no_client_missing", lambda r: r.update_soap_record(FULL), client=False)
add("update_no_client_ok", lambda r: r.update_soap_record(FULL), client=False, local={"soap-1": FULL})
add("update_no_client_other_user", lambda r: r.update_soap_record(replace(FULL, user_id="other")), client=False, local={"soap-1": FULL})
add("update_ok", lambda r: r.update_soap_record(FULL), patch=[{"id": "soap-1"}], enc={})
add("update_mismatch", lambda r: r.update_soap_record(FULL), patch=[])
add("update_permission_passthrough", lambda r: r.update_soap_record(FULL), patch=PermissionError("nope"))
add("update_third_passthrough", lambda r: r.update_soap_record(FULL), patch=ThirdPartyServiceError("direct"))
add("update_generic_error", lambda r: r.update_soap_record(FULL), patch=ValueError("bad"))

# get
add("get_local_hit", lambda r: r.get_soap_record("soap-1"), client=False, local={"soap-1": FULL})
add("get_no_client_miss", lambda r: r.get_soap_record("soap-1"), client=False)
add("get_no_rows", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": []})
add("get_remote_plain", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(FULL)]})
add("get_remote_minimal", lambda r: r.get_soap_record("soap-min"), gets={"soap_records": [row_for(MIN)]})
add("get_remote_encrypted", lambda r: r.get_soap_record("soap-1"), enc={},
    gets={"soap_records": [row_for(FULL, payload={"_encrypted": "enc:" + json.dumps(to_jsonable(FULL), sort_keys=True)})]})
add("get_payload_not_dict", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(FULL, payload="x")]})
add("get_encrypted_no_encryptor", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(FULL, payload={"_encrypted": "enc:{}"})]})
add("get_decrypt_fails", lambda r: r.get_soap_record("soap-1"), enc={"fail_decrypt": True}, gets={"soap_records": [row_for(FULL, payload={"_encrypted": "enc:{}"})]})
add("get_invalid_payload", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(FULL, payload={"id": "soap-1"})]})
add("get_wrong_type_payload", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(FULL, payload={**to_jsonable(FULL), "version": "x"})]})
for label, over in {
    "id": {"id": "different"}, "user": {"user_id": "other"}, "consultation": {"consultation_id": "zzz"},
    "number": {"record_number": "RME-X"}, "url": {"verification_url": "https://evil"},
    "hash_differs": {"integrity_hash_sha256": "b" * 64}, "hash_not_hex": {"integrity_hash_sha256": "z" * 64},
    "hash_type": {"integrity_hash_sha256": None},
}.items():
    add(f"get_mismatch_{label}", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(FULL, **over)]})
_tampered = replace(FULL, patient_name="Tampered")
add("get_hash_not_recomputed", lambda r: r.get_soap_record("soap-1"), gets={"soap_records": [row_for(_tampered)]})

# list
for label, lim in {"zero": 0, "over": 501, "str": "5", "float": 5.0, "bool_true": True}.items():
    add(f"list_limit_{label}", (lambda lim: lambda r: r.list_soap_records("user-1", lim))(lim), gets={"soap_records": []})
add("list_default_empty", lambda r: r.list_soap_records("user-1"), gets={"soap_records": []})
add("list_ok", lambda r: r.list_soap_records("user-1", 10), enc={},
    gets={"soap_records": [row_for(FULL), row_for(MIN), row_for(FULL, payload={"_encrypted": "enc:" + json.dumps(to_jsonable(FULL), sort_keys=True)}, id="soap-1")]})
add("list_payload_not_dict", lambda r: r.list_soap_records("user-1"), gets={"soap_records": [row_for(FULL, payload=[1])]})
add("list_encrypted_no_encryptor", lambda r: r.list_soap_records("user-1"), gets={"soap_records": [row_for(FULL, payload={"_encrypted": "enc:{}"})]})
add("list_decrypted_not_dict", lambda r: r.list_soap_records("user-1"), enc={"decrypt_returns": [1]}, gets={"soap_records": [row_for(FULL, payload={"_encrypted": "enc:{}"})]})
add("list_invalid_payload", lambda r: r.list_soap_records("user-1"), gets={"soap_records": [row_for(FULL, payload={"id": "x"})]})
for label, over in {
    "row_user": {"user_id": "other"}, "row_id": {"id": "other"}, "number": {"record_number": "X"},
    "consultation": {"consultation_id": "z"}, "url": {"verification_url": "u"},
    "hash": {"integrity_hash_sha256": "c" * 64}, "hash_type": {"integrity_hash_sha256": 5},
}.items():
    add(f"list_mismatch_{label}", lambda r: r.list_soap_records("user-1"), gets={"soap_records": [row_for(FULL, **over)]})
add("list_record_other_user", lambda r: r.list_soap_records("user-1"), gets={"soap_records": [row_for(signed(full_record(user_id="x")))]})
add("list_hash_not_recomputed", lambda r: r.list_soap_records("user-1"), gets={"soap_records": [row_for(_tampered)]})
add("list_read_fails", lambda r: r.list_soap_records("user-1"), gets={"soap_records": RuntimeError("down")})


class _Capture(logging.Handler):
    def __init__(self):
        super().__init__()
        self.records = []

    def emit(self, record):
        self.records.append((record.levelname, record.getMessage()))


def _describe_exc(exc):
    cause = exc.__cause__
    return ("exc", type(exc).__name__, str(exc), None if cause is None else (type(cause).__name__, str(cause)),
            exc.__suppress_context__)


def run_scenario(name):
    spec = S[name]
    calls: list = []
    sb = FakeSupabase(calls, gets=spec["gets"], post=spec["post"], patch=spec["patch"],
                      is_configured=spec["configured"]) if spec["client"] else None
    enc = FakeEncryptor(calls, **spec["enc"]) if spec["enc"] is not None else None
    SupabaseSoapRepository._SHARED_SOAP_RECORDS.clear()
    repo = SupabaseSoapRepository(sb, enc)
    for key, value in (spec["local"] or {}).items():
        repo.local_soap_records[key] = value
    capture = _Capture()
    logger = logging.getLogger(LOGGER)
    logger.addHandler(capture)
    previous = logger.level
    logger.setLevel(logging.DEBUG)
    try:
        try:
            outcome = ("ok", asyncio.run(spec["factory"](repo)))
        except Exception as exc:  # noqa: BLE001 - recorded
            outcome = _describe_exc(exc)
    finally:
        logger.removeHandler(capture)
        logger.setLevel(previous)
    cache = {k: v for k, v in repo.local_soap_records.items()}
    SupabaseSoapRepository._SHARED_SOAP_RECORDS.clear()
    return SimpleNamespace(outcome=outcome, calls=calls, logs=capture.records, cache=cache)


# ---- codec scenarios (sync)
def _payload(record=FULL):
    return copy.deepcopy(to_jsonable(record))


def _mutate(payload, path, value):
    target = payload
    for key in path[:-1]:
        target = target[key]
    if value is _DELETE:
        target.pop(path[-1], None)
    else:
        target[path[-1]] = value
    return payload


_DELETE = object()
MUTATIONS: Dict[str, tuple] = {
    "age_negative": (("patient_age",), -1), "age_bool": (("patient_age",), True), "age_float": (("patient_age",), 4.5),
    "gender_bad": (("patient_gender",), "x"), "gender_type": (("patient_gender",), 1),
    "consultation_type": (("consultation_id",), 5),
    "chief_type": (("subjective", "chief_complaint"), 1), "hpi_type": (("subjective", "history_of_present_illness"), None),
    "allergies_type": (("subjective", "allergies"), "x"), "allergies_item": (("subjective", "allergies"), [1]),
    "chronic_type": (("subjective", "chronic_conditions"), {}), "onset_type": (("subjective", "onset_duration"), 3),
    "pain_range": (("subjective", "pain_scale"), 11), "pain_bool": (("subjective", "pain_scale"), True),
    "vitals_type": (("objective", "vital_signs"), []), "lab_type": (("objective", "lab_findings"), {}),
    "skin_type": (("objective", "skin_findings"), []), "wound_type": (("objective", "wound_findings"), "x"),
    "diag_type": (("assessment", "primary_diagnosis"), "x"), "differential_type": (("assessment", "differential_diagnoses"), {}),
    "urgency_type": (("assessment", "triage_urgency"), 1), "urgency_value": (("assessment", "triage_urgency"), "purple"),
    "urgency_not_assessed": (("assessment", "triage_urgency"), "not_assessed"),
    "emergency_type": (("assessment", "is_emergency"), "yes"), "emergency_none": (("assessment", "is_emergency"), None),
    "summary_type": (("assessment", "clinical_summary"), 1), "guidelines_type": (("assessment", "cited_guidelines"), "x"),
    "meds_type": (("plan", "prescribed_medications"), {}), "meds_item": (("plan", "prescribed_medications"), ["x"]),
    "firstaid_item": (("plan", "first_aid_and_care"), [2]), "referral_type": (("plan", "referral_facility"), []),
    "instructions_type": (("plan", "doctor_instructions"), None),
    "lab_item_type": (("objective", "lab_findings"), ["x"]),
    "lab_missing_name": (("objective", "lab_findings"), [{"loinc_code": "a", "unit": "u", "status": "s", "ref_range": "r", "value": 1}]),
    "lab_value_str": (("objective", "lab_findings"), [{"test_name": "a", "loinc_code": "a", "unit": "u", "status": "s", "ref_range": "r", "value": "1"}]),
    "lab_value_bool": (("objective", "lab_findings"), [{"test_name": "a", "loinc_code": "a", "unit": "u", "status": "s", "ref_range": "r", "value": True}]),
    "lab_value_nan": (("objective", "lab_findings"), [{"test_name": "a", "loinc_code": "a", "unit": "u", "status": "s", "ref_range": "r", "value": float("nan")}]),
    "lab_value_inf": (("objective", "lab_findings"), [{"test_name": "a", "loinc_code": "a", "unit": "u", "status": "s", "ref_range": "r", "value": float("inf")}]),
    "skin_class_type": (("objective", "skin_findings", "predicted_class"), 1),
    "skin_risk_type": (("objective", "skin_findings", "risk_level"), 1),
    "skin_risk_value": (("objective", "skin_findings", "risk_level"), "extreme"),
    "skin_conf_type": (("objective", "skin_findings", "confidence"), "x"),
    "skin_conf_range": (("objective", "skin_findings", "confidence"), 1.5),
    "skin_conf_negative": (("objective", "skin_findings", "confidence"), -0.1),
    "skin_abcde_type": (("objective", "skin_findings", "abcde_score"), 3),
    "wound_type_type": (("objective", "wound_findings", "wound_type"), 1),
    "wound_phase_type": (("objective", "wound_findings", "healing_phase"), 1),
    "wound_days_type": (("objective", "wound_findings", "estimated_days"), 14),
    "wound_infection_type": (("objective", "wound_findings", "infection_signs"), "x"),
    "wound_tetanus_type": (("objective", "wound_findings", "tetanus_risk"), "x"),
    "wound_emergency_value": (("objective", "wound_findings", "emergency_level"), "purple"),
    "wound_summary_type": (("objective", "wound_findings", "clinical_summary"), 1),
    "entries_type": (("entries",), {}), "entries_item": (("entries",), ["x"]),
    "entry_id_type": (("entries",), [{"entry_id": 1, "created_at": "t"}]),
    "entry_created_type": (("entries",), [{"entry_id": "e", "created_at": 1}]),
    "unified_type": (("unified_summary",), 1), "version_zero": (("version",), 0), "version_bool": (("version",), True),
    "version_str": (("version",), "2"), "meds_regular_type": (("regular_medications",), "x"),
    "ai_status_type": (("ai_status",), 1), "ai_status_value": (("ai_status",), "robot"),
    # _from_jsonable front-door checks
    "id_blank": (("id",), "  "), "number_missing": (("record_number",), _DELETE), "name_type": (("patient_name",), 1),
    "verification_type": (("verification_url",), None), "subjective_type": (("subjective",), []),
    "plan_type": (("plan",), "x"), "objective_missing_key": (("objective", "vital_signs"), _DELETE),
    "subjective_missing_key": (("subjective", "chief_complaint"), _DELETE),
    "assessment_missing_key": (("assessment", "clinical_summary"), _DELETE),
    "plan_missing_key": (("plan", "doctor_instructions"), _DELETE),
    "disclaimer_blank": (("legal_disclaimer",), ""),
    # accepted variations
    "ok_skin_none": (("objective", "skin_findings"), None), "ok_wound_none": (("objective", "wound_findings"), None),
    "ok_pain_ten": (("subjective", "pain_scale"), 10), "ok_pain_zero": (("subjective", "pain_scale"), 0),
    "ok_age_zero": (("patient_age",), 0), "ok_conf_zero": (("objective", "skin_findings", "confidence"), 0.0),
    "ok_version_one": (("version",), 1), "ok_conf_over_by_epsilon": (("objective", "skin_findings", "confidence"), 1.0000001),
    "ok_gender_female": (("patient_gender",), "female"), "ok_age_none": (("patient_age",), None),
    "ok_conf_int": (("objective", "skin_findings", "confidence"), 1),
    "ok_no_entries_key": (("entries",), _DELETE), "ok_entries_none_value_defaults": (("entries",), [{"entry_id": "e", "created_at": "t"}]),
    "ok_extra_nested_defaults": (("subjective", "allergies"), _DELETE),
}


def mutated_payload(name):
    path, value = MUTATIONS[name]
    return _mutate(_payload(), path, value)


def codec_outcome(fn, payload):
    try:
        return ("ok", fn(payload))
    except Exception as exc:  # noqa: BLE001
        return ("exc", type(exc).__name__, str(exc), exc.__context__ is None)


def rich_value_payload():
    """Payload whose free-form dicts hold date, datetime, UUID, tuple and nested values."""
    record = replace(
        FULL,
        objective=replace(FULL.objective, vital_signs={
            "measured_on": dt.date(2026, 3, 15), "at": dt.datetime(2026, 3, 15, 10, 30),
            "device": uuid.UUID(int=7), "pair": (1, 2), "nested": {"d": dt.date(2026, 1, 2), "l": [uuid.UUID(int=8)]},
        }),
    )
    return record

"""Task 12 characterization harness: triage use case and repository, patient profile repository,
SupabaseClient.list_owned_storage_objects and SupabaseWoundRepository._map_row_to_record.

Goldens are produced by record_task12_expected.py from the base commit (009ed3c). Every collaborator
is a recording fake; each scenario pins the whole result (or error type/message), every call in
order with full arguments, printed output and log records.
"""

import asyncio
import contextlib
import copy
import hashlib
import io
import json
import logging

import httpx

from task11_support import Recorder, exc_info, frozen, ser

from app.application.dtos.triage_dtos import TriageEvaluationInput
from app.application.use_cases.evaluate_triage import EvaluateTriageUseCase
from app.core.encryption import EncryptionError
from app.domain.entities.patient_profile import (
    EmergencyContactItem,
    EmergencySosSettings,
    PatientMedicalProfile,
)
from app.domain.entities.triage import TriageFinding, TriageUrgency
from app.infrastructure.database.supabase_client import SupabaseClient
from app.infrastructure.database.supabase_patient_profile_repository import SupabasePatientProfileRepository
from app.infrastructure.database.supabase_triage_repository import SupabaseTriageRepository
from app.infrastructure.database.supabase_wound_repository import SupabaseWoundRepository


class _LogCapture(logging.Handler):
    def __init__(self):
        super().__init__(level=logging.DEBUG)
        self.records = []

    def emit(self, record):
        self.records.append([record.name, record.levelname, record.getMessage()])


def scenario(coro_factory, recorder):
    """Run under frozen time; pin result-or-error, calls, stdout and log records."""
    capture = _LogCapture()
    root = logging.getLogger()
    root.addHandler(capture)
    stdout = io.StringIO()
    try:
        with frozen(), contextlib.redirect_stdout(stdout):
            try:
                out = {"result": ser(asyncio.run(coro_factory()))}
            except Exception as exc:  # noqa: BLE001 - errors are pinned behavior
                out = exc_info(exc)
                if exc.__cause__ is not None:
                    out["cause"] = f"{type(exc.__cause__).__name__}: {exc.__cause__}"
    finally:
        root.removeHandler(capture)
    out["calls"] = recorder.calls
    out["stdout"] = stdout.getvalue()
    out["logs"] = [r for r in capture.records if r[0].startswith("app")]
    return out


# --- EvaluateTriageUseCase.execute ----------------------------------------------------------------

class FakeTriageRepo:
    def __init__(self, recorder, outcome="sess-1"):
        self.recorder = recorder
        self.outcome = outcome

    async def save_triage_session(self, user_id, finding, consultation_id=None):
        self.recorder.log("repo", "save_triage_session", user_id, finding, consultation_id)
        if isinstance(self.outcome, Exception):
            raise self.outcome
        return self.outcome


def _triage(inp, outcome="sess-1"):
    recorder = Recorder()
    use_case = EvaluateTriageUseCase(FakeTriageRepo(recorder, outcome))
    return scenario(lambda: use_case.execute(copy.deepcopy(inp)), recorder)


def _inp(complaint, **kw):
    return TriageEvaluationInput(user_id="user-1", chief_complaint=complaint, **kw)


RED_PHRASES = {
    "chest_pain": "Saya nyeri dada menjalar ke lengan",
    "breathless": "sesak napas sejak pagi",
    "unconscious": "ayah tidak sadarkan diri",
    "fainted": "tadi pingsan mendadak",
    "blue_lips": "bibir membiru",
    "vomit_blood": "muntah darah",
    "stroke_face": "wajah mencong dan bicara pelo",
    "stroke_limb": "lengan kiri tiba tiba lemah",
    "headache": "sakit kepala hebat yang muncul mendadak",
    "seizure": "anak kejang",
    "anaphylaxis": "lidah terasa membengkak",
    "bleeding": "perdarahan tidak berhenti",
    "english": "shortness of breath",
}

TRIAGE_CASES = {}
for _name, _phrase in RED_PHRASES.items():
    TRIAGE_CASES[f"red_{_name}"] = (lambda p=_phrase: _triage(_inp(p, duration_days=1, pain_scale=5)))
TRIAGE_CASES.update({
    "red_in_additional_symptoms": lambda: _triage(_inp("batuk", additional_symptoms="dan sesak napas")),
    "red_with_consultation": lambda: _triage(_inp("kejang", consultation_id="c-1", pain_scale=0)),
    "red_repo_returns_none": lambda: _triage(_inp("kejang"), outcome=None),
    "red_repo_raises": lambda: _triage(_inp("kejang", duration_days=2), outcome=RuntimeError("db down")),
    "red_repo_raises_value_error": lambda: _triage(_inp("pingsan"), outcome=ValueError("x")),
    "unknown_missing_both": lambda: _triage(_inp("batuk pilek")),
    "unknown_missing_pain": lambda: _triage(_inp("batuk pilek", duration_days=3)),
    "unknown_missing_duration": lambda: _triage(_inp("batuk pilek", pain_scale=2)),
    "unknown_complete_zero": lambda: _triage(_inp("batuk pilek", duration_days=0, pain_scale=0)),
    "unknown_complete_high_pain": lambda: _triage(_inp("nyeri perut", duration_days=30, pain_scale=10)),
    "unknown_negated_red_flag": lambda: _triage(_inp("tidak sesak napas", duration_days=1, pain_scale=1)),
    "unknown_negated_after": lambda: _triage(_inp("nyeri dada tidak ada", duration_days=1)),
    "unknown_with_additional": lambda: _triage(_inp("batuk", additional_symptoms="pilek", pain_scale=1)),
    "unknown_empty_additional": lambda: _triage(_inp("batuk", additional_symptoms="", pain_scale=1)),
    "unknown_with_consultation": lambda: _triage(_inp("batuk", consultation_id="c-9", duration_days=1)),
    "unknown_repo_none": lambda: _triage(_inp("batuk"), outcome=None),
    "unknown_repo_raises": lambda: _triage(_inp("batuk"), outcome=RuntimeError("db down")),
    "unknown_empty_complaint": lambda: _triage(_inp("")),
})


# --- SupabaseTriageRepository.save_triage_session --------------------------------------------------

class FakeTriageClient:
    def __init__(self, recorder, get=None, patch=None, post=None):
        self.recorder = recorder
        self.responses = {"get": get, "patch": patch, "post": post}

    async def _respond(self, method, *args):
        self.recorder.log("client", method, *args)
        value = self.responses[method]
        if isinstance(value, Exception):
            raise value
        return copy.deepcopy(value)

    async def get(self, table, params=None):
        return await self._respond("get", table, params)

    async def patch(self, table, params, data):
        return await self._respond("patch", table, params, data)

    async def post(self, table, data):
        return await self._respond("post", table, data)


_RED = TriageFinding(
    chief_complaint="sesak", urgency=TriageUrgency.RED, is_emergency=True,
    emergency_instruction="119", cited_guidelines=["G1", "G2"], recommended_action="Hubungi 119",
    duration_days=2, pain_scale=7,
)
_UNKNOWN = TriageFinding(
    chief_complaint="batuk", urgency=TriageUrgency.UNKNOWN, is_emergency=False,
    recommended_action="Periksa", duration_days=None, pain_scale=None,
)
_UNKNOWN_DATA = TriageFinding(
    chief_complaint="batuk", urgency=TriageUrgency.UNKNOWN, is_emergency=False,
    recommended_action="Periksa", duration_days=3, pain_scale=0,
)
_YELLOW_FLAGGED = TriageFinding(
    chief_complaint="x", urgency=TriageUrgency.YELLOW, is_emergency=True, duration_days=None, pain_scale=4,
)

_EXISTING = [{"id": "c-1", "user_id": "u-1", "chief_complaint": "awal"}]


def _save(finding, consultation_id=None, **responses):
    recorder = Recorder()
    repo = SupabaseTriageRepository(FakeTriageClient(recorder, **responses))
    return scenario(lambda: repo.save_triage_session("u-1", finding, consultation_id), recorder)


TRIAGE_REPO_CASES = {
    "post_red": lambda: _save(_RED, post=[{"id": "new-1"}]),
    "post_unknown": lambda: _save(_UNKNOWN, post=[{"id": 42}]),
    "post_empty_list": lambda: _save(_UNKNOWN, post=[]),
    "post_none": lambda: _save(_UNKNOWN, post=None),
    "post_dict": lambda: _save(_UNKNOWN, post={"id": "x"}),
    "post_no_id": lambda: _save(_UNKNOWN, post=[{}]),
    "post_empty_id": lambda: _save(_UNKNOWN, post=[{"id": ""}]),
    "post_none_id": lambda: _save(_UNKNOWN, post=[{"id": None}]),
    "post_raises": lambda: _save(_RED, post=RuntimeError("boom")),
    "post_row_not_dict": lambda: _save(_RED, post=["x"]),
    "empty_consultation_id_posts": lambda: _save(_RED, consultation_id="", post=[{"id": "p"}]),
    "consult_get_not_list": lambda: _save(_RED, consultation_id="c-1", get={"id": "c-1"}),
    "consult_get_empty": lambda: _save(_RED, consultation_id="c-1", get=[]),
    "consult_get_raises": lambda: _save(_RED, consultation_id="c-1", get=RuntimeError("g")),
    "consult_id_mismatch": lambda: _save(_RED, consultation_id="c-1", get=[{"id": "c-2", "user_id": "u-1"}]),
    "consult_user_mismatch": lambda: _save(_RED, consultation_id="c-1", get=[{"id": "c-1", "user_id": "u-2"}]),
    "consult_no_changes": lambda: _save(_UNKNOWN, consultation_id="c-1", get=_EXISTING),
    "consult_metadata_only": lambda: _save(_UNKNOWN_DATA, consultation_id="c-1", get=_EXISTING,
                                           patch=[{"id": "c-1"}]),
    "consult_emergency": lambda: _save(_RED, consultation_id="c-1", get=_EXISTING, patch=[{"id": "c-1"}]),
    "consult_emergency_no_complaint": lambda: _save(
        _RED, consultation_id="c-1", get=[{"id": "c-1", "user_id": "u-1"}], patch=[{"id": "c-1"}]),
    "consult_flag_without_red": lambda: _save(_YELLOW_FLAGGED, consultation_id="c-1", get=_EXISTING,
                                              patch=[{"id": "c-1"}]),
    "consult_patch_other_id": lambda: _save(_RED, consultation_id="c-1", get=_EXISTING, patch=[{"id": "c-9"}]),
    "consult_patch_empty": lambda: _save(_RED, consultation_id="c-1", get=_EXISTING, patch=[]),
    "consult_patch_raises": lambda: _save(_RED, consultation_id="c-1", get=_EXISTING, patch=RuntimeError("p")),
    "consult_existing_not_dict": lambda: _save(_RED, consultation_id="c-1", get=["x"]),
}


# --- SupabasePatientProfileRepository.get/save_medical_profile -------------------------------------

class FakeProfileClient:
    def __init__(self, recorder, get=None, upsert=None, patch=None, configured=True):
        self.recorder = recorder
        self.responses = {"get": get, "upsert": upsert, "patch": patch}
        if configured is not None:
            self.is_configured = configured

    async def _respond(self, method, *args):
        self.recorder.log("client", method, *args)
        value = self.responses[method]
        if isinstance(value, Exception):
            raise value
        return copy.deepcopy(value)

    async def get(self, table, params=None):
        return await self._respond("get", table, params)

    async def upsert(self, table, data):
        return await self._respond("upsert", table, data)

    async def patch(self, table, params, data):
        return await self._respond("patch", table, params, data)


class FakeEncryptor:
    def __init__(self, recorder, payload=None, configured=True, fail=None):
        self.recorder = recorder
        self.payload = payload
        self.is_configured = configured
        self.fail = fail

    def decrypt_json(self, token, aad=""):
        self.recorder.log("enc", "decrypt_json", token, aad=aad)
        if self.fail:
            raise self.fail
        return copy.deepcopy(self.payload)

    def encrypt_json(self, payload, aad=""):
        self.recorder.log("enc", "encrypt_json", payload, aad=aad)
        if self.fail:
            raise self.fail
        return "enc:" + json.dumps(payload, sort_keys=True, ensure_ascii=False)


_FULL_PAYLOAD = {
    "full_name": "Siti", "birth_date": "1990-01-02", "gender": "female", "address": "Jl. A",
    "phone": "0812", "emergency_contact": " 0813 ",
    "emergency_contacts": [
        {"id": "c1", "name": "Ibu", "relationship": "Ibu", "phone": "0814", "telegram_chat_id": 77,
         "telegram_username": "ibu", "enabled_for_sos": False, "invite_token": "t1"},
        {"id": "c2", "name": " Ayah ", "telegram_chat_id": True},
        {"id": "", "name": "skip"},
        {"id": "c3", "name": ""},
        "not-a-dict",
        {"id": 5, "name": 6, "telegram_chat_id": "9", "enabled_for_sos": 0},
    ],
    "sos_settings": {"message_template": "  " + "x" * 600, "include_location": 0, "auto_alert_on_crisis_chat": ""},
    "allergies": ["udang", " ", "", 5], "chronic_conditions": ("DM",), "regular_medications": None,
    "nik": "3201",
}

_ROW_TIMES = {"medical_profile_updated_at": "2026-01-01T00:00:00+00:00", "medical_profile_prompted_at": None}


def _get(rows=None, payload=None, configured=True, client_none=False, enc="ok", get_error=None):
    recorder = Recorder()
    client = None if client_none else FakeProfileClient(
        recorder, get=get_error if get_error else rows, configured=configured)
    encryptor = {
        "ok": FakeEncryptor(recorder, payload=payload),
        "none": None,
        "unconfigured": FakeEncryptor(recorder, payload=payload, configured=False),
        "fail": FakeEncryptor(recorder, fail=EncryptionError("bad tag")),
        "other_fail": FakeEncryptor(recorder, fail=ValueError("weird")),
    }[enc]
    repo = SupabasePatientProfileRepository(client, encryptor)
    return scenario(lambda: repo.get_medical_profile("u-1"), recorder)


def _legacy(**overrides):
    row = {"id": "u-1", "full_name": "Budi", "birth_date": "1980-05-05", "gender": "male",
           "allergies": ["debu"], "chronic_conditions": ["HT"], "emergency_contact": "0815", **_ROW_TIMES}
    row.update(overrides)
    return [row]


PROFILE_GET_CASES = {
    "client_none": lambda: _get(client_none=True),
    "client_unconfigured": lambda: _get(rows=[], configured=False),
    "client_no_flag": lambda: _get(rows=[], configured=None),
    "get_raises": lambda: _get(get_error=RuntimeError("down")),
    "no_rows": lambda: _get(rows=[]),
    "rows_none": lambda: _get(rows=None),
    "encrypted_full": lambda: _get(rows=[{"encrypted_medical_profile": "tok", **_ROW_TIMES}], payload=_FULL_PAYLOAD),
    "encrypted_minimal": lambda: _get(rows=[{"encrypted_medical_profile": "tok"}], payload={}),
    "encrypted_legacy_contact_only": lambda: _get(
        rows=[{"encrypted_medical_profile": "tok"}],
        payload={"emergency_contact": "0816", "emergency_contacts": [], "sos_settings": "bad"}),
    "encrypted_blank_legacy": lambda: _get(
        rows=[{"encrypted_medical_profile": "tok"}], payload={"emergency_contact": "   "}),
    "encrypted_empty_template": lambda: _get(
        rows=[{"encrypted_medical_profile": "tok"}], payload={"sos_settings": {"message_template": "   "}}),
    "encrypted_no_encryptor": lambda: _get(rows=[{"encrypted_medical_profile": "tok"}], enc="none"),
    "encrypted_unconfigured": lambda: _get(rows=[{"encrypted_medical_profile": "tok"}], enc="unconfigured"),
    "encrypted_decrypt_fails": lambda: _get(rows=[{"encrypted_medical_profile": "tok"}], enc="fail"),
    "encrypted_other_error": lambda: _get(rows=[{"encrypted_medical_profile": "tok"}], enc="other_fail"),
    "encrypted_payload_not_dict": lambda: _get(rows=[{"encrypted_medical_profile": "tok"}], payload=["x"]),
    "legacy_valid": lambda: _get(rows=_legacy()),
    "legacy_all_none": lambda: _get(rows=[{"full_name": None, "birth_date": None, "gender": None,
                                           "allergies": [], "chronic_conditions": []}]),
    "legacy_missing_lists": lambda: _get(rows=[{}]),
    "legacy_empty_token": lambda: _get(rows=_legacy(encrypted_medical_profile="")),
    "legacy_bad_name": lambda: _get(rows=_legacy(full_name=5)),
    "legacy_bad_birth": lambda: _get(rows=_legacy(birth_date=19800505)),
    "legacy_bad_gender_type": lambda: _get(rows=_legacy(gender=1)),
    "legacy_bad_gender_value": lambda: _get(rows=_legacy(gender="other")),
    "legacy_allergies_not_list": lambda: _get(rows=_legacy(allergies="debu")),
    "legacy_allergies_none": lambda: _get(rows=_legacy(allergies=None)),
    "legacy_allergy_blank": lambda: _get(rows=_legacy(allergies=[" "])),
    "legacy_allergy_not_str": lambda: _get(rows=_legacy(allergies=[1])),
    "legacy_chronic_not_list": lambda: _get(rows=_legacy(chronic_conditions={"a": 1})),
    "legacy_chronic_blank": lambda: _get(rows=_legacy(chronic_conditions=[""])),
    "legacy_chronic_not_str": lambda: _get(rows=_legacy(chronic_conditions=[None])),
    "legacy_blank_contact": lambda: _get(rows=_legacy(emergency_contact="  ")),
    "legacy_empty_name": lambda: _get(rows=_legacy(full_name="")),
}


def _profile(**overrides):
    profile = PatientMedicalProfile(
        user_id="u-1", full_name="Siti", birth_date="1990-01-02", gender="female", address="Jl. A",
        phone=" 0812 ", emergency_contact="0813",
        emergency_contacts=[
            EmergencyContactItem(id="c1", name="Ibu", relationship="Ibu", phone="0814",
                                 telegram_chat_id=77, telegram_username="ibu", enabled_for_sos=False,
                                 invite_token="t1"),
            EmergencyContactItem(id="c2", name="Ayah"),
        ],
        sos_settings=EmergencySosSettings(message_template="Tolong", include_location=False,
                                          auto_alert_on_crisis_chat=True),
        allergies=["udang"], chronic_conditions=["DM"], regular_medications=["metformin"], nik="3201",
    )
    for key, value in overrides.items():
        setattr(profile, key, value)
    return profile


def _save_profile(profile, configured=True, enc="ok", upsert=None, patch=None):
    recorder = Recorder()
    client = FakeProfileClient(recorder, upsert=upsert if upsert is not None else [{}], patch=patch,
                               configured=configured)
    encryptor = {
        "ok": FakeEncryptor(recorder),
        "none": None,
        "unconfigured": FakeEncryptor(recorder, configured=False),
        "fail": FakeEncryptor(recorder, fail=EncryptionError("no key")),
    }[enc]
    repo = SupabasePatientProfileRepository(client, encryptor)
    return scenario(lambda: repo.save_medical_profile(profile), recorder)


PROFILE_SAVE_CASES = {
    "full_with_phone": lambda: _save_profile(_profile()),
    "no_phone": lambda: _save_profile(_profile(phone=None)),
    "blank_phone": lambda: _save_profile(_profile(phone="   ")),
    "prompted_preset": lambda: _save_profile(_profile(medical_profile_prompted_at="2025-01-01T00:00:00+00:00")),
    "empty_contacts_none": lambda: _save_profile(_profile(emergency_contacts=None)),
    "phone_patch_fails": lambda: _save_profile(_profile(), patch=RuntimeError("patch")),
    "upsert_fails": lambda: _save_profile(_profile(), upsert=RuntimeError("upsert")),
    "upsert_encryption_error": lambda: _save_profile(_profile(), upsert=EncryptionError("odd")),
    "encrypt_fails": lambda: _save_profile(_profile(), enc="fail"),
    "no_encryptor": lambda: _save_profile(_profile(), enc="none"),
    "encryptor_unconfigured": lambda: _save_profile(_profile(), enc="unconfigured"),
    "client_unconfigured": lambda: _save_profile(_profile(), configured=False),
    "phone_not_str": lambda: _save_profile(_profile(phone=5)),
}


# --- SupabaseClient.list_owned_storage_objects -----------------------------------------------------

OWNER = "8F14E45F-CEEA-467A-9575-1B5A3C4D2E10"


class FakeResponse:
    def __init__(self, payload, status_error=None, json_error=None):
        self.payload = payload
        self.status_error = status_error
        self.json_error = json_error

    def raise_for_status(self):
        if self.status_error:
            raise self.status_error

    def json(self):
        if self.json_error:
            raise self.json_error
        return self.payload


class FakeAsyncClient:
    script = None
    recorder = None

    def __init__(self, *args, **kwargs):
        FakeAsyncClient.recorder.log("httpx", "AsyncClient", *args, **kwargs)

    async def __aenter__(self):
        return self

    async def __aexit__(self, *exc):
        FakeAsyncClient.recorder.log("httpx", "close")
        return False

    async def post(self, url, headers=None, json=None, timeout=None):
        FakeAsyncClient.recorder.log("httpx", "post", url, headers=headers, json=json, timeout=timeout)
        response = FakeAsyncClient.script(json["prefix"], json["offset"])
        if isinstance(response, Exception):
            raise response
        return response


def _storage_client(configured=True):
    client = SupabaseClient.__new__(SupabaseClient)
    client.base_url = "https://proj.supabase.co"
    client.service_key = "service"
    client.is_configured = configured
    client.headers = {"apikey": "service", "Authorization": "Bearer service"}
    return client


def _rows(*names_and_ids):
    return [{"name": name, "id": rid} for name, rid in names_and_ids]


def _listing(script, owner=OWNER, bucket="medical-scans", configured=True, summarize=False):
    recorder = Recorder()
    FakeAsyncClient.script = staticmethod(script)
    FakeAsyncClient.recorder = recorder

    async def go():
        result = await _storage_client(configured).list_owned_storage_objects(bucket, owner)
        if summarize:
            digest = hashlib.sha256("\n".join(result).encode()).hexdigest()
            return {"count": len(result), "head": result[:3], "tail": result[-3:], "sha256": digest}
        return result

    original = httpx.AsyncClient
    httpx.AsyncClient = FakeAsyncClient
    try:
        out = scenario(go, recorder)
    finally:
        httpx.AsyncClient = original
    if summarize:
        out["call_count"] = len(out["calls"])
        out["calls"] = out["calls"][:4] + out["calls"][-3:]
    return out


_P = OWNER.lower()


def _tree(prefix, offset):
    return FakeResponse({
        f"{_P}/": _rows(("a.jpg", "id-a"), ("skin", None), ("wound", None)),
        f"{_P}/skin/": _rows(("s1.png", "id-s1"), ("deep", None)),
        f"{_P}/skin/deep/": _rows(("d.png", "id-d")),
        f"{_P}/wound/": [],
    }[prefix])


def _paged(prefix, offset):
    if offset == 0:
        return FakeResponse([{"name": f"f{i:04d}", "id": f"i{i}"} for i in range(1000)])
    if offset == 1000:
        return FakeResponse([{"name": f"f{i:04d}", "id": f"i{i}"} for i in range(1000, 1000 + 1000)])
    return FakeResponse([{"name": "last", "id": "x"}])


def _too_many(prefix, offset):
    return FakeResponse([{"name": f"f{offset + i}", "id": "x"} for i in range(1000)])


def _one(payload, **kw):
    return lambda prefix, offset: FakeResponse(payload, **kw)


_REQ = httpx.Request("POST", "https://proj.supabase.co/storage")

STORAGE_CASES = {
    "not_configured": lambda: _listing(_tree, configured=False),
    "owner_not_uuid": lambda: _listing(_tree, owner="abc"),
    "owner_none": lambda: _listing(_tree, owner=None),
    "owner_int": lambda: _listing(_tree, owner=123),
    "tree": lambda: _listing(_tree),
    "bucket_quoted": lambda: _listing(_one([]), bucket="a b/c?"),
    "paged": lambda: _listing(_paged, summarize=True),
    "too_many": lambda: _listing(_too_many, summarize=True),
    "exactly_page": lambda: _listing(lambda p, o: FakeResponse(
        [{"name": f"n{i}", "id": "x"} for i in range(1000)] if o == 0 else []), summarize=True),
    "duplicate_folder": lambda: _listing(lambda p, o: FakeResponse(
        _rows(("d", None), ("d", None)) if p == f"{_P}/" else [])),
    "folder_then_file_same_name": lambda: _listing(lambda p, o: FakeResponse(
        _rows(("x", None), ("x", "id-x")) if p == f"{_P}/" else _rows(("y", "id-y")))),
    "rows_not_list": lambda: _listing(_one({"name": "a"})),
    "row_not_dict": lambda: _listing(_one(["a"])),
    "name_missing": lambda: _listing(_one([{"id": "x"}])),
    "name_empty": lambda: _listing(_one(_rows(("", "x")))),
    "name_dot": lambda: _listing(_one(_rows((".", "x")))),
    "name_dotdot": lambda: _listing(_one(_rows(("..", "x")))),
    "name_slash": lambda: _listing(_one(_rows(("a/b", "x")))),
    "name_backslash": lambda: _listing(_one(_rows(("a\\b", "x")))),
    "name_int": lambda: _listing(_one(_rows((5, "x")))),
    "id_empty": lambda: _listing(_one(_rows(("a", "")))),
    "id_int": lambda: _listing(_one(_rows(("a", 5)))),
    "valid_then_invalid": lambda: _listing(_one(_rows(("a", "x"), ("b", 0)))),
    "status_error": lambda: _listing(_one([], status_error=httpx.HTTPStatusError(
        "500", request=_REQ, response=httpx.Response(500, request=_REQ)))),
    "json_error": lambda: _listing(_one(None, json_error=ValueError("not json"))),
    "post_raises": lambda: _listing(lambda p, o: httpx.ConnectError("refused")),
}


# --- SupabaseWoundRepository._map_row_to_record ----------------------------------------------------

def _wound_row(**overrides):
    row = {
        "id": "w-1", "user_id": "u-1", "wound_type": "abrasion", "healing_phase": "inflammatory",
        "estimated_healing_min_days": 3, "estimated_healing_max_days": 7, "infection_signs": False,
        "first_aid_steps": [{"step": 1}], "consultation_id": "c-1", "image_path": "u-1/a.jpg",
        "tetanus_risk": True, "emergency_level": "yellow", "clinical_summary": "ok",
        "created_at": "2026-01-01T00:00:00Z",
    }
    row.update(overrides)
    return row


def _map(row):
    def go():
        return SupabaseWoundRepository._map_row_to_record(row)
    try:
        out = {"result": ser(go())}
    except Exception as exc:  # noqa: BLE001
        out = exc_info(exc)
        if exc.__cause__ is not None:
            out["cause"] = f"{type(exc.__cause__).__name__}: {exc.__cause__}"
    return out


_MINIMAL = {"id": "w", "user_id": "u", "wound_type": "t", "infection_signs": True, "first_aid_steps": []}

WOUND_CASES = {
    "full": lambda: _map(_wound_row()),
    "minimal": lambda: _map(dict(_MINIMAL)),
    "phase_none_days_set": lambda: _map(_wound_row(healing_phase=None)),
    "phase_none_days_none": lambda: _map(_wound_row(healing_phase=None, estimated_healing_min_days=None,
                                                    estimated_healing_max_days=None)),
    "phase_invalid": lambda: _map(_wound_row(healing_phase="bad")),
    "phase_unhashable": lambda: _map(_wound_row(healing_phase=["inflammatory"])),
    "phase_other_values": lambda: [_map(_wound_row(healing_phase=v)) for v in ("proliferative", "maturation")],
    "phase_days_missing": lambda: _map(_wound_row(estimated_healing_min_days=None)),
    "min_bool": lambda: _map(_wound_row(estimated_healing_min_days=True)),
    "min_negative": lambda: _map(_wound_row(estimated_healing_min_days=-1)),
    "min_zero_max_zero": lambda: _map(_wound_row(estimated_healing_min_days=0, estimated_healing_max_days=0)),
    "max_lt_min": lambda: _map(_wound_row(estimated_healing_max_days=2)),
    "max_float": lambda: _map(_wound_row(estimated_healing_max_days=7.0)),
    "max_bool": lambda: _map(_wound_row(estimated_healing_min_days=0, estimated_healing_max_days=True)),
    "id_blank": lambda: _map(_wound_row(id="  ")),
    "id_int": lambda: _map(_wound_row(id=1)),
    "user_blank": lambda: _map(_wound_row(user_id="")),
    "user_none": lambda: _map(_wound_row(user_id=None)),
    "type_blank": lambda: _map(_wound_row(wound_type=" ")),
    "type_list": lambda: _map(_wound_row(wound_type=["a"])),
    "infection_int": lambda: _map(_wound_row(infection_signs=1)),
    "steps_tuple": lambda: _map(_wound_row(first_aid_steps=({"a": 1},))),
    "steps_not_dict": lambda: _map(_wound_row(first_aid_steps=[{"a": 1}, "b"])),
    "tetanus_str": lambda: _map(_wound_row(tetanus_risk="yes")),
    "tetanus_none": lambda: _map(_wound_row(tetanus_risk=None)),
    "level_unknown": lambda: _map(_wound_row(emergency_level="orange")),
    "level_int": lambda: _map(_wound_row(emergency_level=1)),
    "level_each": lambda: [_map(_wound_row(emergency_level=v)) for v in ("green", "red", None)],
    "summary_int": lambda: _map(_wound_row(clinical_summary=1)),
    "consultation_int": lambda: _map(_wound_row(consultation_id=1)),
    "image_int": lambda: _map(_wound_row(image_path=1)),
    "created_int": lambda: _map(_wound_row(created_at=1)),
    "many_invalid": lambda: _map(_wound_row(id=None, healing_phase="bad")),
    "empty_row": lambda: _map({}),
    "phase_enum_member": lambda: _map(_wound_row(healing_phase="maturation", estimated_healing_min_days=5,
                                                 estimated_healing_max_days=5)),
}

"""Scenarios for characterizing the SOAP router handlers (Task 7).

Handlers are resolved by endpoint name from the full FastAPI app, so the harness does
not depend on which module a handler lives in. Every collaborator is a recording fake;
outcomes are plain data (response dumps, HTTP status/detail, headers, ordered calls).
"""

import asyncio
import os
from dataclasses import dataclass, field
from types import SimpleNamespace
from typing import Any, Dict, List

from fastapi import HTTPException, Response

from app.application.dtos.soap_dtos import ExportSoapDocumentOutput
from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
from app.core.errors import EntityNotFoundException, ThirdPartyServiceError
from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.presentation.api.v1.schemas.soap_schemas import (
    SoapExportRequest, SoapPreviewRequest, SoapSaveRequest, SoapShareOptionsRequest,
    SoapSourcesRequest,
)
from app.domain.entities.soap_record import SubjectiveData
from soap_fixtures import full_record, legacy_object, minimal_record

SOAP_PATH_PREFIX = "/api/v1/soap"


def soap_routes():
    """SOAP route contexts of the full app in registration order (includes are flattened)."""
    from app.main import app
    flat = []
    for route in app.routes:
        if hasattr(route, "effective_route_contexts"):
            flat.extend(route.effective_route_contexts())
        else:
            flat.append(route)
    return [r for r in flat if getattr(r, "path", "").startswith(SOAP_PATH_PREFIX)]


def route_snapshot():
    """Registration-ordered (path, methods, name, response_model, status_code, n_dependencies, tags)."""
    rows = []
    for route in soap_routes():
        model = route.response_model
        rows.append((
            route.path, tuple(sorted(route.methods)), route.name,
            None if model is None else model.__name__, route.status_code,
            len(route.dependencies), tuple(route.tags),
        ))
    return rows


def _closure_values(call):
    code = getattr(call, "__code__", None)
    cells = getattr(call, "__closure__", None) or ()
    if code is None:
        return ()
    return tuple(sorted((n, c.cell_contents) for n, c in zip(code.co_freevars, cells)
                        if isinstance(c.cell_contents, (str, int, float, bool))))


def _call_name(call):
    owner = call if hasattr(call, "__qualname__") else type(call)
    return f"{owner.__module__}.{owner.__qualname__}"


def dependency_tree(dependant):
    """Nested (module.qualname, closure scalars such as rate-limit bucket/limits, children)."""
    return tuple(
        (_call_name(d.call), _closure_values(d.call), dependency_tree(d))
        for d in dependant.dependencies
    )


def dependency_snapshot():
    """Registration-ordered (route name, full dependant tree incl. route-level dependencies)."""
    return [(r.name, dependency_tree(r.dependant)) for r in soap_routes()]


def endpoint(name):
    for route in soap_routes():
        if route.name == name:
            return route.endpoint
    raise KeyError(name)


class Recorder:
    """Async-method recorder: behaviour[method] is a value, an Exception (raised) or a callable."""

    def __init__(self, calls, label, behaviour):
        self._calls, self._label, self._behaviour = calls, label, behaviour

    def __getattr__(self, method):
        async def call(*args, **kwargs):
            self._calls.append((f"{self._label}.{method}", args, kwargs))
            result = self._behaviour.get(method)
            if isinstance(result, BaseException):
                raise result
            if callable(result):
                return result(*args, **kwargs)
            return result
        return call


class FakeShareUseCase(Recorder):
    def __init__(self, calls, behaviour):
        super().__init__(calls, "share", behaviour)
        self.records = Recorder(calls, "records", behaviour.get("records", {}))
        self.shares = Recorder(calls, "shares", behaviour.get("shares", {}))


def _bundle():
    return {
        "soap": full_record(),
        "latest_medical_profile": {"full_name": "Budi", "age_years": 42, "allergies": ["Penisilin"]},
        "share_options": {"include_nik": False, "include_phone": True},
    }


def _evidence_bundle():
    return EvidenceBundle(
        profile={"full_name": "Budi", "age_years": 42},
        items=[
            EvidenceItem(source_type="lab", source_id="L1", captured_at="2026-03-15T00:00:00+00:00",
                         title="Hemoglobin", facts={"value": 9.5}, quality="partial", missing=["unit"]),
            EvidenceItem(source_type="skin", source_id="S1", captured_at="2026-03-16T00:00:00+00:00",
                         title="Kulit", facts={}, quality="complete", missing=[]),
        ],
        completeness=["Belum ada data luka"],
    )


PREVIEW_DTO = SimpleNamespace(**{
    "record_id": "soap-1", "record_number": "RME-1", "patient_name": "Budi", "patient_nik_masked": "320***",
    "patient_age": 42, "patient_gender": "male", "created_at": "2026-03-15", "subjective": {"a": 1},
    "objective": {}, "assessment": {}, "plan": {}, "integrity_hash_sha256": "h", "verification_url": "u",
    "legal_disclaimer": "d"})
LOOKUP = LookupError("Tidak ditemukan <x>")
THIRD = ThirdPartyServiceError("rahasia")
COPY = {"id": "copy-1", "saved_at": "2026-03-15T11:00:00+00:00"}
SHARE = {"id": "share-1", "created_at": "2026-03-15T11:00:00+00:00",
         "share_options": {"include_nik": True}}

SOURCES = SoapSourcesRequest(
    consultation_id="c-1", screening_record_id="sc-1",
    measurement_record_ids=["m1", "m2"], lab_record_ids=["l1"],
    skin_record_ids=["s1"], wound_record_ids=["w1"], manual_note="  catatan  ",
)
SOURCES_BLANK_NOTE = SoapSourcesRequest(manual_note="   ")
PREVIEW_REQ = SoapPreviewRequest(
    user_id="user-1", consultation_id="11111111-1111-1111-1111-111111111111",
    patient_latitude=-6.2, patient_longitude=106.8, manual_note="  nyeri  ",
    lab_record_ids=["l1"], skin_record_ids=["s1"], wound_record_ids=["w1"],
)
PREVIEW_REQ_BLANK = SoapPreviewRequest(manual_note="  ")

# name -> (endpoint name, kwargs builder key, behaviours)
# Each scenario: dict(endpoint=..., kwargs=<dict of plain kwargs>, uc=<collab behaviour>, access=<behaviour>)
SCENARIOS: Dict[str, dict] = {
    "session_send_ok": dict(endpoint="send_session_soap", kw=dict(appointment_id="ap-1", body="rec-1"), uc={"send_private": None}),
    "session_send_lookup": dict(endpoint="send_session_soap", kw=dict(appointment_id="ap-1", body="rec-1"), uc={"send_private": LOOKUP}),
    "session_send_third": dict(endpoint="send_session_soap", kw=dict(appointment_id="ap-1", body="rec-1"), uc={"send_private": THIRD}),
    "session_get_ok": dict(endpoint="get_session_soap", kw=dict(appointment_id="ap-1"), uc={"private_records": [full_record(), minimal_record()]}),
    "session_get_lookup": dict(endpoint="get_session_soap", kw=dict(appointment_id="ap-1"), uc={"private_records": LOOKUP}),
    "session_get_third": dict(endpoint="get_session_soap", kw=dict(appointment_id="ap-1"), uc={"private_records": THIRD}),
    "session_save_ok": dict(endpoint="save_session_soap", kw=dict(appointment_id="ap-1", record_id="rec-1"), uc={"save_private": COPY}),
    "session_save_lookup": dict(endpoint="save_session_soap", kw=dict(appointment_id="ap-1", record_id="rec-1"), uc={"save_private": LOOKUP}),
    "session_save_third": dict(endpoint="save_session_soap", kw=dict(appointment_id="ap-1", record_id="rec-1"), uc={"save_private": THIRD}),
    "share_ok_no_payload": dict(endpoint="share_soap_record", kw=dict(record_id="rec-1", payload=None), uc={"create": ("tok-123", SHARE)}),
    "share_ok_payload": dict(endpoint="share_soap_record", kw=dict(record_id="rec-1", payload=SoapShareOptionsRequest(include_nik=True, include_phone=True)), uc={"create": ("tok-123", SHARE)}),
    "share_lookup": dict(endpoint="share_soap_record", kw=dict(record_id="rec-1", payload=None), uc={"create": LOOKUP}),
    "share_third": dict(endpoint="share_soap_record", kw=dict(record_id="rec-1", payload=None), uc={"create": THIRD}),
    "share_status_active": dict(endpoint="soap_share_status", kw=dict(record_id="rec-1"), uc={"records": {"get_soap_record": full_record()}, "shares": {"active_for_record": SHARE}}),
    "share_status_inactive": dict(endpoint="soap_share_status", kw=dict(record_id="rec-1"), uc={"records": {"get_soap_record": full_record()}, "shares": {"active_for_record": None}}),
    "share_status_missing": dict(endpoint="soap_share_status", kw=dict(record_id="rec-1"), uc={"records": {"get_soap_record": None}}),
    "share_status_other_user": dict(endpoint="soap_share_status", kw=dict(record_id="rec-1"), uc={"records": {"get_soap_record": full_record(user_id="other")}}),
    "share_status_third": dict(endpoint="soap_share_status", kw=dict(record_id="rec-1"), uc={"records": {"get_soap_record": THIRD}}),
    "share_revoke_ok": dict(endpoint="revoke_soap_share", kw=dict(record_id="rec-1"), uc={"shares": {"active_for_record": SHARE, "revoke": True}}),
    "share_revoke_none": dict(endpoint="revoke_soap_share", kw=dict(record_id="rec-1"), uc={"shares": {"active_for_record": None}}),
    "share_revoke_false": dict(endpoint="revoke_soap_share", kw=dict(record_id="rec-1"), uc={"shares": {"active_for_record": SHARE, "revoke": False}}),
    "share_revoke_third": dict(endpoint="revoke_soap_share", kw=dict(record_id="rec-1"), uc={"shares": {"active_for_record": THIRD}}),
    "shared_view_ok": dict(endpoint="view_shared_soap", kw=dict(token="tok-123"), uc={"view_bundle": _bundle()}),
    "shared_view_minimal_bundle": dict(endpoint="view_shared_soap", kw=dict(token="tok-123"), uc={"view_bundle": {"soap": minimal_record()}}),
    "shared_view_lookup": dict(endpoint="view_shared_soap", kw=dict(token="tok-123"), uc={"view_bundle": LOOKUP}),
    "shared_view_third": dict(endpoint="view_shared_soap", kw=dict(token="tok-123"), uc={"view_bundle": THIRD}),
    "shared_save_ok": dict(endpoint="save_shared_soap", kw=dict(token="tok-123"), uc={"save": COPY}),
    "shared_save_perm": dict(endpoint="save_shared_soap", kw=dict(token="tok-123"), uc={"save": PermissionError("Dilarang <x>")}),
    "shared_save_lookup": dict(endpoint="save_shared_soap", kw=dict(token="tok-123"), uc={"save": LOOKUP}),
    "shared_save_third": dict(endpoint="save_shared_soap", kw=dict(token="tok-123"), uc={"save": THIRD}),
    "doctor_history_doctor": dict(endpoint="doctor_soap_history", kw={}, uc={"shares": {"doctor_role": "doctor", "list_copies": [{"id": "c1"}]}}),
    "doctor_history_applicant": dict(endpoint="doctor_soap_history", kw={}, uc={"shares": {"doctor_role": "doctor_applicant", "list_copies": []}}),
    "doctor_history_patient": dict(endpoint="doctor_soap_history", kw={}, uc={"shares": {"doctor_role": "patient"}}),
    "doctor_history_third": dict(endpoint="doctor_soap_history", kw={}, uc={"shares": {"doctor_role": THIRD}}),
    "evidence_ok": dict(endpoint="preview_soap_evidence", kw=dict(req=SOURCES), uc={"execute": (_evidence_bundle(), None)}),
    "evidence_blank_note": dict(endpoint="preview_soap_evidence", kw=dict(req=SOURCES_BLANK_NOTE), uc={"execute": (_evidence_bundle(), None)}),
    "evidence_perm": dict(endpoint="preview_soap_evidence", kw=dict(req=SOURCES), uc={"execute": PermissionError("Bukan milik Anda")}),
    "evidence_value": dict(endpoint="preview_soap_evidence", kw=dict(req=SOURCES), uc={"execute": ValueError("Sumber tidak valid")}),
    "evidence_third": dict(endpoint="preview_soap_evidence", kw=dict(req=SOURCES), uc={"execute": THIRD}),
    "save_to_soap_ok": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="append", target_record_id="rec-1", sources=SOURCES)), uc={"execute": SimpleNamespace(record=full_record())}),
    "save_to_soap_legacy_record": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES_BLANK_NOTE)), uc={"execute": SimpleNamespace(record=legacy_object(full_record(subjective=full_record().subjective.__class__(chief_complaint="x", history_of_present_illness="y", onset_duration="12 HARI lalu"))))}),
    "save_to_soap_falsy_v2_fields": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES)), uc={"execute": SimpleNamespace(record=legacy_object(minimal_record(), version=0, ai_status="", unified_summary=None, regular_medications=None, entries=None))}),
    "save_to_soap_weeks_duration": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES)), uc={"execute": SimpleNamespace(record=full_record(subjective=SubjectiveData(chief_complaint="x", history_of_present_illness="y", onset_duration="2 minggu")))}),
    "save_to_soap_no_onset": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES)), uc={"execute": SimpleNamespace(record=minimal_record())}),
    "save_to_soap_perm": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES)), uc={"execute": PermissionError("Tidak boleh")}),
    "save_to_soap_value": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES)), uc={"execute": ValueError("Mode salah")}),
    "save_to_soap_third": dict(endpoint="save_to_soap", kw=dict(req=SoapSaveRequest(mode="new", sources=SOURCES)), uc={"execute": THIRD}),
    "history_list_ok": dict(endpoint="list_soap_history", kw={}, uc={"list_soap_records": [full_record(), minimal_record(), legacy_object(minimal_record())]}),
    "history_list_third": dict(endpoint="list_soap_history", kw={}, uc={"list_soap_records": THIRD}),
    "history_get_ok": dict(endpoint="get_soap_history_record", kw=dict(record_id="rec-1"), uc={"get_soap_record": full_record()}),
    "history_get_missing": dict(endpoint="get_soap_history_record", kw=dict(record_id="rec-1"), uc={"get_soap_record": None}),
    "history_get_other_user": dict(endpoint="get_soap_history_record", kw=dict(record_id="rec-1"), uc={"get_soap_record": full_record(user_id="other")}),
    "history_get_third": dict(endpoint="get_soap_history_record", kw=dict(record_id="rec-1"), uc={"get_soap_record": THIRD}),
    "preview_ok": dict(endpoint="preview_soap_record", kw=dict(req=PREVIEW_REQ), uc={"execute": PREVIEW_DTO}),
    "preview_blank_note": dict(endpoint="preview_soap_record", kw=dict(req=PREVIEW_REQ_BLANK), uc={"execute": PREVIEW_DTO}),
    "preview_forged_user": dict(endpoint="preview_soap_record", kw=dict(req=SoapPreviewRequest(user_id="intruder")), uc={"execute": PREVIEW_DTO}),
    "preview_bad_consultation_id": dict(endpoint="preview_soap_record", kw=dict(req=SoapPreviewRequest(consultation_id="not-a-uuid")), uc={"execute": PREVIEW_DTO}),
    "preview_not_owner": dict(endpoint="preview_soap_record", kw=dict(req=PREVIEW_REQ), owns=False, uc={"execute": PREVIEW_DTO}),
    "preview_access_backend_down": dict(endpoint="preview_soap_record", kw=dict(req=PREVIEW_REQ), owns=THIRD, uc={"execute": PREVIEW_DTO}),
    "preview_value": dict(endpoint="preview_soap_record", kw=dict(req=PREVIEW_REQ_BLANK), uc={"execute": ValueError("Data kurang")}),
    "preview_third": dict(endpoint="preview_soap_record", kw=dict(req=PREVIEW_REQ_BLANK), uc={"execute": THIRD}),
    "export_ok": dict(endpoint="export_soap_document", kw=dict(req=SoapExportRequest(record_id="rec-1")), uc={"execute": ExportSoapDocumentOutput(record_id="rec-1", content="<html>é</html>", mime_type="text/html", filename="soap.html")}),
    "export_third": dict(endpoint="export_soap_document", kw=dict(req=SoapExportRequest(record_id="rec-1")), uc={"execute": THIRD}),
    "export_notfound": dict(endpoint="export_soap_document", kw=dict(req=SoapExportRequest(record_id="rec-1")), uc={"execute": EntityNotFoundException("x")}),
}


def _normalise(value):
    if hasattr(value, "model_dump"):
        return (type(value).__name__, value.model_dump())
    if isinstance(value, dict):
        return {k: _normalise(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_normalise(v) for v in value]
    return value


def run_scenario(name, monkeypatch=None):
    spec = SCENARIOS[name]
    calls: List[Any] = []
    fn = endpoint(spec["endpoint"])
    uc_behaviour = dict(spec.get("uc", {}))
    uc = FakeShareUseCase(calls, uc_behaviour)
    kwargs: Dict[str, Any] = {}
    params = set(fn.__code__.co_varnames[:fn.__code__.co_argcount])
    kw = dict(spec["kw"])
    if "body" in kw:
        kw["body"] = SimpleNamespace(record_id=kw["body"])
    kwargs.update(kw)
    if "user_id" in params:
        kwargs["user_id"] = "user-1"
    if "authenticated_user" in params:
        kwargs["authenticated_user"] = "user-1"
    response = Response()
    if "response" in params:
        kwargs["response"] = response
    for key in ("use_case", "repository"):
        if key in params:
            kwargs[key] = uc if fn.__name__ in _SHARE_HANDLERS else Recorder(calls, "use_case" if key == "use_case" else "repo", uc_behaviour)
    if "groups" in params:
        kwargs["groups"] = Recorder(calls, "groups", {"assign_record": "grp-1"})
    if "access" in params:
        owns = spec.get("owns", True)
        kwargs["access"] = AuthorizePatientAccessUseCase(Recorder(calls, "access_repo", {"owns_consultation": owns}))
    try:
        result = asyncio.run(fn(**kwargs))
        outcome = ("ok", _normalise(result))
    except HTTPException as exc:
        outcome = ("http", exc.status_code, exc.detail)
    except Exception as exc:  # noqa: BLE001 - recorded, not swallowed
        outcome = ("exc", type(exc).__name__, str(exc))
    headers = sorted((k, v) for k, v in response.headers.items() if k != "content-length")
    return SimpleNamespace(outcome=outcome, calls=calls, headers=headers)


_SHARE_HANDLERS = {
    "send_session_soap", "get_session_soap", "save_session_soap", "share_soap_record",
    "soap_share_status", "revoke_soap_share", "view_shared_soap", "save_shared_soap",
    "doctor_soap_history",
}


def with_public_url():
    """Pin PUBLIC_WEB_URL so share URLs are deterministic; returns a restore callable."""
    from app.core.config import get_settings
    previous = os.environ.get("PUBLIC_WEB_URL")
    os.environ["PUBLIC_WEB_URL"] = "https://soap.example.test/"
    get_settings.cache_clear()

    def restore():
        if previous is None:
            os.environ.pop("PUBLIC_WEB_URL", None)
        else:
            os.environ["PUBLIC_WEB_URL"] = previous
        get_settings.cache_clear()
    return restore


def openapi_soap_paths():
    """OpenAPI path items (operation ids, tags, params, schemas refs) of the SOAP routes."""
    from app.main import app
    app.openapi_schema = None
    schema = app.openapi()
    return {k: v for k, v in schema["paths"].items() if k.startswith(SOAP_PATH_PREFIX)}

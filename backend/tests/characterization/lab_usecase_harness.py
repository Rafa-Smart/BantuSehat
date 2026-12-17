"""Scenario harness for NormalizeLabReportUseCase.execute and SupabaseLabRepository (Task 9).

All collaborators append to one ordered call log (kwargs included). stdout (the use case
print()s degraded-RAG notices) and log records are captured and pinned too.
"""

import asyncio
import contextlib
import io
import logging
import math

from app.application.dtos.lab_dtos import LabScanInput
from app.application.use_cases.normalize_lab_report import NormalizeLabReportUseCase
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.domain.entities.medical_knowledge import MedicalKnowledgeChunk
from app.infrastructure.database.supabase_lab_repository import SupabaseLabRepository


def item(name="Hemoglobin", status=LabValueStatus.NORMAL, panic=False, value=13.0, code="718-7"):
    return LabTestItem(test_name=name, loinc_code=code, extracted_value=value, unit="g/dL", ref_min=12.0,
                       ref_max=16.0, status=status, is_panic=panic, original_line=f"{name} {value}")


def chunk(i=1):
    return MedicalKnowledgeChunk(
        id=f"c{i}", disease_name=f"Param {i}", icd_10_code="718-7", topic_category="interpretasi_lab_kemenkes",
        content_chunk="isi", source_title="PIDK", source_chapter="Bab II", page_number=22 + i,
        source_url="https://example.invalid", similarity=0.9)


NORMAL = [item("Hemoglobin"), item("Hematokrit", code="4544-3")]
LOW = item("Hemoglobin", LabValueStatus.LOW, value=9.0)
HIGH = item("Glukosa Puasa", LabValueStatus.HIGH, value=185.0, code="1558-6")
PANIC = item("Trombosit", LabValueStatus.PANIC, True, 15000.0, "777-3")
MANY_ABNORMAL = [item(f"Tes{i}", LabValueStatus.HIGH, value=float(i), code=f"c{i}") for i in range(7)]


class Recorder:
    def __init__(self, items, citations=None, embed_exc=None, match_exc=None, interp=None, interp_exc=None,
                 convert="converted text", convert_exc=None, save_exc=None, parse_exc=None):
        self.calls = []
        self.items = items
        self.citations = citations if citations is not None else []
        self.embed_exc, self.match_exc = embed_exc, match_exc
        self.interp, self.interp_exc = interp, interp_exc
        self.convert, self.convert_exc = convert, convert_exc
        self.save_exc, self.parse_exc = save_exc, parse_exc

    # extractor
    def convert_document_to_markdown(self, file_path):
        self.calls.append(["extractor.convert", file_path])
        if self.convert_exc:
            raise self.convert_exc
        return self.convert

    def parse_lab_text(self, raw_text, gender, patient_age_years=None):
        self.calls.append(["extractor.parse", raw_text if len(raw_text) < 80 else f"<{len(raw_text)} chars>", gender,
                           patient_age_years])
        if self.parse_exc:
            raise self.parse_exc
        return self.items

    def parse_reported_percentages(self, raw_text):
        return []

    # gemini
    def generate_embedding(self, text):
        self.calls.append(["gemini.embedding", text])
        if self.embed_exc:
            raise self.embed_exc
        return [0.25, 0.5]

    def generate_lab_interpretation(self, abnormal_items, context_chunks=None):
        self.calls.append(["gemini.interpret", repr(abnormal_items), repr(context_chunks)])
        if self.interp_exc:
            raise self.interp_exc
        return self.interp or "Ringkasan AI"

    # knowledge repo
    async def match_guidelines(self, **kwargs):
        self.calls.append(["knowledge.match", sorted(kwargs.items())])
        if self.match_exc:
            raise self.match_exc
        return self.citations

    # lab repo
    async def save_lab_records(self, user_id, consultation_id, records):
        self.calls.append(["lab.save", user_id, consultation_id, repr(records)])
        if self.save_exc:
            raise self.save_exc
        return [f"rec-{i}" for i in range(len(records))]


def _inp(**over):
    base = dict(user_id="u1", gender="female", patient_age_years=30, raw_text="Hemoglobin 9 g/dL", consultation_id="co1")
    base.update(over)
    return LabScanInput(**base)


CITES = [chunk(1), chunk(2)]

SCENARIOS = {
    "age_negative": (dict(patient_age_years=-1), dict(items=NORMAL)),
    "age_121": (dict(patient_age_years=121), dict(items=NORMAL)),
    "age_zero_ok": (dict(patient_age_years=0), dict(items=NORMAL)),
    "age_120_ok": (dict(patient_age_years=120), dict(items=NORMAL)),
    "all_normal": ({}, dict(items=NORMAL)),
    "all_normal_no_consultation": (dict(consultation_id=None), dict(items=NORMAL)),
    "raw_text_none_no_file": (dict(raw_text=None), dict(items=NORMAL)),
    "file_path_wins_over_raw_text": (dict(file_path="/tmp/report.pdf"), dict(items=NORMAL, convert="Hemoglobin 14 g/dL")),
    "file_path_only": (dict(raw_text=None, file_path="/tmp/report.pdf"), dict(items=NORMAL)),
    "file_convert_value_error": (dict(file_path="/tmp/r.pdf"), dict(items=NORMAL, convert_exc=ValueError("dokumen rusak"))),
    "file_convert_service_error": (dict(file_path="/tmp/r.pdf"), dict(items=NORMAL, convert_exc=ThirdPartyServiceError("ocr down"))),
    "text_exactly_limit": (dict(raw_text="x" * 200_000), dict(items=NORMAL)),
    "text_over_limit": (dict(raw_text="x" * 200_001), dict(items=NORMAL)),
    "converted_text_over_limit": (dict(file_path="/tmp/r.pdf"), dict(items=NORMAL, convert="y" * 200_001)),
    "converted_text_empty_string": (dict(file_path="/tmp/r.pdf"), dict(items=NORMAL, convert="")),
    "parse_error_propagates": ({}, dict(items=[], parse_exc=ValueError("kolom tabel"))),
    "no_items": ({}, dict(items=[])),
    "abnormal_ok_with_citations": ({}, dict(items=[LOW, *NORMAL], citations=CITES)),
    "abnormal_two_with_citations": ({}, dict(items=[LOW, HIGH, *NORMAL], citations=CITES, interp="Dua temuan")),
    "panic_with_citations": ({}, dict(items=[PANIC, LOW], citations=CITES)),
    "abnormal_no_citations_safe_summary": ({}, dict(items=[LOW, *NORMAL], citations=[])),
    "panic_no_citations_safe_summary": ({}, dict(items=[PANIC, LOW], citations=[])),
    "many_abnormal_no_citations_names_cut": ({}, dict(items=MANY_ABNORMAL, citations=[])),
    "embedding_failure_degrades": ({}, dict(items=[LOW], embed_exc=RuntimeError("embed down"))),
    "embedding_failure_panic_degrades": ({}, dict(items=[PANIC], embed_exc=ThirdPartyServiceError("embed down"))),
    "match_failure_degrades": ({}, dict(items=[LOW, HIGH], match_exc=RuntimeError("db down"))),
    "interpretation_failure_degrades": ({}, dict(items=[LOW], citations=CITES, interp_exc=RuntimeError("llm"))),
    "interpretation_failure_panic_degrades": ({}, dict(items=[PANIC], citations=CITES, interp_exc=ThirdPartyServiceError("llm"))),
    "interpretation_empty_string_kept": ({}, dict(items=[LOW], citations=CITES, interp="")),
    "save_failure_propagates": ({}, dict(items=NORMAL, save_exc=ThirdPartyServiceError("Hasil lab belum berhasil disimpan."))),
    "save_failure_after_rag": ({}, dict(items=[LOW], citations=CITES, save_exc=RuntimeError("db"))),
    "male_young_gender_passthrough": (dict(gender="male", patient_age_years=12), dict(items=[LOW])),
    "keyboard_interrupt_not_swallowed": ({}, dict(items=[LOW], embed_exc=KeyboardInterrupt())),
}


def run_use_case(name):
    inp_over, rec_kwargs = SCENARIOS[name]
    rec = Recorder(**rec_kwargs)
    use_case = NormalizeLabReportUseCase(extractor=rec, lab_repo=rec, knowledge_repo=rec, gemini_service=rec)
    out = io.StringIO()
    try:
        with contextlib.redirect_stdout(out):
            result = {"value": repr(asyncio.run(use_case.execute(_inp(**inp_over))))}
    except BaseException as exc:  # noqa: BLE001
        cause = exc.__cause__
        result = {"error": f"{type(exc).__name__}: {exc}",
                  "cause": None if cause is None else f"{type(cause).__name__}: {cause}"}
    result["calls"] = rec.calls
    result["stdout"] = out.getvalue()
    return result


def run_safe_summary_direct():
    """The private fallback summary text is part of the contract the use case relies on."""
    return {
        "normal_nonpanic": NormalizeLabReportUseCase._safe_abnormal_summary([LOW], False),
        "panic": NormalizeLabReportUseCase._safe_abnormal_summary([PANIC], True),
        "empty_names": NormalizeLabReportUseCase._safe_abnormal_summary([], False),
        "empty_names_panic": NormalizeLabReportUseCase._safe_abnormal_summary([], True),
        "five_names": NormalizeLabReportUseCase._safe_abnormal_summary(MANY_ABNORMAL, False),
    }


# ----------------------------------------------------------------------------- repository


class FakeClient:
    def __init__(self, get=None, post=None, configured=True, has_flag=True):
        self.calls = []
        self._get, self._post = get, post
        if has_flag:
            self.is_configured = configured

    async def get(self, table, params=None):
        self.calls.append(["get", table, params])
        if isinstance(self._get, BaseException):
            raise self._get
        return self._get

    async def post(self, table, data):
        self.calls.append(["post", table, data])
        if isinstance(self._post, BaseException):
            raise self._post
        return self._post


def row(name="Hemoglobin", loinc="718-7", unit="g/dL", status="low", value=9.5, rmin=12.0, rmax=16.0,
        created="2026-01-02T03:04:05Z", consultation="co1", **over):
    base = dict(test_name=name, loinc_code=loinc, unit=unit, status=status, extracted_value=value, ref_min=rmin,
                ref_max=rmax, created_at=created, consultation_id=consultation)
    base.update(over)
    return base


def _without(r, key):
    r = dict(r)
    r.pop(key)
    return r


VALID = [row(), row("Hematokrit", "4544-3", "%", "normal", 40, 36, 48),
         row("Trombosit", "777-3", "/uL", "panic", 15000, 150000, 450000)]

REPO_SCENARIOS = {
    "not_configured": (dict(get=[row()], configured=False), {}),
    "no_flag_attribute_defaults_configured": (dict(get=[row()], has_flag=False), {}),
    "empty_list": (dict(get=[]), {}),
    "not_a_list": (dict(get={"a": 1}), {}),
    "none_response": (dict(get=None), {}),
    "row_not_dict": (dict(get=[row(), "x"]), {}),
    "single_valid": (dict(get=[row()]), {}),
    "same_group_two_items": (dict(get=[row(), row("Hematokrit", "4544-3", "%", "normal", 40, 36, 48)]), {}),
    "groups_by_consultation_and_created": (dict(get=[
        row(), row(created="2026-01-03T00:00:00Z"), row(consultation="co2"), row(consultation=None),
        row("Hematokrit", "4544-3", "%", "normal", 40, 36, 48, consultation=None)]), {}),
    "valid_mixed_panic": (dict(get=VALID), {}),
    "limit_one_slices": (dict(get=[row(consultation="a"), row(consultation="b"), row(consultation="c")]), dict(limit=1)),
    "limit_default_params": (dict(get=[row()]), {}),
    "limit_three_params": (dict(get=[row(consultation=str(i)) for i in range(5)]), dict(limit=3)),
    "int_values_become_float": (dict(get=[row(value=9, rmin=12, rmax=16)]), {}),
    "ref_equal_ok": (dict(get=[row(value=5, rmin=5, rmax=5)]), {}),
    "ref_min_gt_max": (dict(get=[row(rmin=20.0, rmax=10.0)]), {}),
    "status_invalid_string": (dict(get=[row(status="bogus")]), {}),
    "status_none": (dict(get=[row(status=None)]), {}),
    "status_unhashable": (dict(get=[row(status=["low"])]), {}),
    "status_checked_before_other_fields": (dict(get=[row(status="bogus", name="")]), {}),
    "first_row_decides": (dict(get=[row(name=""), row(status="bogus")]), {}),
    "second_row_invalid_status": (dict(get=[row(), row(status="bogus")]), {}),
    "name_blank": (dict(get=[row(name="  ")]), {}),
    "name_non_str": (dict(get=[row(name=5)]), {}),
    "name_missing": (dict(get=[_without(row(), "test_name")]), {}),
    "loinc_blank": (dict(get=[row(loinc="")]), {}),
    "loinc_non_str": (dict(get=[row(loinc=5)]), {}),
    "unit_blank": (dict(get=[row(unit=" ")]), {}),
    "unit_non_str": (dict(get=[row(unit=None)]), {}),
    "created_blank": (dict(get=[row(created="")]), {}),
    "created_non_str": (dict(get=[row(created=5)]), {}),
    "created_missing": (dict(get=[_without(row(), "created_at")]), {}),
    "consultation_non_str": (dict(get=[row(consultation=5)]), {}),
    "consultation_missing_ok": (dict(get=[_without(row(), "consultation_id")]), {}),
    "value_bool": (dict(get=[row(value=True)]), {}),
    "value_str": (dict(get=[row(value="9.5")]), {}),
    "value_none": (dict(get=[row(value=None)]), {}),
    "value_nan": (dict(get=[row(value=math.nan)]), {}),
    "value_inf": (dict(get=[row(value=math.inf)]), {}),
    "ref_min_bool": (dict(get=[row(rmin=False)]), {}),
    "ref_min_str": (dict(get=[row(rmin="12")]), {}),
    "ref_max_none": (dict(get=[row(rmax=None)]), {}),
    "ref_max_inf": (dict(get=[row(rmax=-math.inf)]), {}),
    "ref_min_nan_compare": (dict(get=[row(rmin=math.nan)]), {}),
    "client_generic_error": (dict(get=RuntimeError("connection reset secret")), {}),
    "client_service_error": (dict(get=ThirdPartyServiceError("Supabase mati")), {}),
}

SAVE_SCENARIOS = {
    "save_empty": (dict(post=[]), []),
    "save_ok": (dict(post=[{"id": "a"}, {"id": "b"}]), [item(), item("Hematokrit")]),
    "save_short_ids": (dict(post=[{"id": "a"}, {"id": ""}]), [item(), item("Hematokrit")]),
    "save_not_list": (dict(post={"id": "a"}), [item()]),
    "save_empty_response": (dict(post=[]), [item()]),
    "save_error": (dict(post=RuntimeError("down")), [item()]),
    "save_service_error": (dict(post=ThirdPartyServiceError("Hasil lab belum berhasil disimpan. Periksa koneksi dan coba lagi.")), [item()]),
}


class _LogCapture(logging.Handler):
    def __init__(self):
        super().__init__(logging.DEBUG)
        self.records = []

    def emit(self, record):
        if record.name != "asyncio":
            self.records.append([record.name, record.levelname, record.getMessage()])


def _guard(coro_factory):
    handler = _LogCapture()
    root = logging.getLogger()
    old = root.level
    root.addHandler(handler)
    root.setLevel(logging.DEBUG)
    try:
        try:
            result = {"value": repr(asyncio.run(coro_factory()))}
        except BaseException as exc:  # noqa: BLE001
            cause = exc.__cause__
            result = {"error": f"{type(exc).__name__}: {exc}",
                      "cause": None if cause is None else f"{type(cause).__name__}: {cause}",
                      "suppress_context": exc.__suppress_context__}
    finally:
        root.removeHandler(handler)
        root.setLevel(old)
    result["logs"] = handler.records
    return result


def run_history(name):
    client_kwargs, call_kwargs = REPO_SCENARIOS[name]
    client = FakeClient(**client_kwargs)
    repo = SupabaseLabRepository(client)
    result = _guard(lambda: repo.get_user_lab_history("user-1", **call_kwargs))
    result["client_calls"] = client.calls
    return result


def run_save(name):
    client_kwargs, records = SAVE_SCENARIOS[name]
    client = FakeClient(**client_kwargs)
    repo = SupabaseLabRepository(client)
    result = _guard(lambda: repo.save_lab_records("user-1", "co1", records))
    result["client_calls"] = client.calls
    return result

"""Scenario harness for SupabaseMedicineRepository and OpenFdaMedicineClient (Task 10).

Time is frozen (FROZEN_NOW) by replacing the `datetime` name in every supabase_medicine* module so
the 90-day freshness and expiry rules and the emitted ISO timestamps are deterministic. Whole
Medicine objects are pinned via repr; client/HTTP calls are pinned with full arguments.
"""

import asyncio
import contextlib
import logging
import sys
from datetime import datetime as _real_datetime, timedelta, timezone
from types import SimpleNamespace
from unittest.mock import patch

import httpx

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.database.supabase_medicine_repository import SupabaseMedicineRepository
from app.infrastructure.external.openfda_medicine_client import OpenFdaMedicineClient, _clean_text

FROZEN_NOW = _real_datetime(2026, 6, 15, 12, 0, 0, tzinfo=timezone.utc)


class FrozenDatetime(_real_datetime):
    @classmethod
    def now(cls, tz=None):
        return FROZEN_NOW if tz is None else FROZEN_NOW.astimezone(tz)


@contextlib.contextmanager
def frozen_time():
    stack = contextlib.ExitStack()
    for name, module in list(sys.modules.items()):
        if name.startswith("app.infrastructure.database.supabase_medicine") and getattr(module, "datetime", None) in (
                _real_datetime, FrozenDatetime):
            stack.enter_context(patch.object(module, "datetime", FrozenDatetime))
    with stack:
        yield


class _Records(logging.Handler):
    def __init__(self):
        super().__init__(logging.DEBUG)
        self.records = []

    def emit(self, record):
        self.records.append([record.name, record.levelname, record.getMessage()])


@contextlib.contextmanager
def capture(*names):
    handler = _Records()
    loggers = [logging.getLogger(n) for n in names]
    for lg in loggers:
        lg.addHandler(handler)
        lg.setLevel(logging.DEBUG)
    try:
        yield handler.records
    finally:
        for lg in loggers:
            lg.removeHandler(handler)


def _iso(delta_days):
    return (FROZEN_NOW + timedelta(days=delta_days)).isoformat()


def base_row(**over):
    row = {
        "id": 7, "generic_name": "  Paracetamol ", "brand_names": [" Panadol ", "Sanmol"], "drug_class": "Bebas",
        "is_prescription_required": False, "is_verified": True, "bpom_registration_number": " DBL1234567890A1 ",
        "source_url": " https://cekbpom.pom.go.id/product/123 ",
        "clinical_source_url": "https://pionas.pom.go.id/monografi/parasetamol",
        "verified_at": _iso(-10), "registration_expires_at": (FROZEN_NOW + timedelta(days=200)).date().isoformat(),
        "online_search_query": "paracetamol 500 mg", "indication": "x", "standard_dosage": "y",
    }
    row.update(over)
    return row


def without(*keys, **over):
    row = base_row(**over)
    for key in keys:
        row.pop(key, None)
    return row


MAP_CASES = {
    "valid": base_row(),
    "valid_no_online_query": without("online_search_query"),
    "valid_brand_names_missing": without("brand_names"),
    "valid_empty_brands": base_row(brand_names=[]),
    "valid_keras_rx": base_row(drug_class="Keras", is_prescription_required=True),
    "valid_bebas_terbatas": base_row(drug_class="Bebas Terbatas"),
    "valid_herbal": base_row(drug_class="Herbal"),
    "valid_rx_bebas": base_row(is_prescription_required=True),
    "valid_kemkes_clinical": base_row(clinical_source_url="https://www.kemkes.go.id/a"),
    "valid_kemkes_exact": base_row(clinical_source_url="https://kemkes.go.id/a"),
    "valid_clinical_upper_host": base_row(clinical_source_url="https://DATA.KEMKES.GO.ID/x"),
    "valid_port_443": base_row(source_url="https://cekbpom.pom.go.id:443/p"),
    "valid_clinical_port_443": base_row(clinical_source_url="https://pionas.pom.go.id:443/p"),
    "valid_naive_verified_at": base_row(verified_at="2026-06-10T08:30:00"),
    "valid_z_verified_at": base_row(verified_at="2026-06-10T08:30:00Z"),
    "valid_offset_verified_at": base_row(verified_at="2026-06-10T15:30:00+07:00"),
    "valid_expires_with_time": base_row(registration_expires_at="2027-03-04T10:00:00Z"),
    "valid_expires_tomorrow": base_row(registration_expires_at="2026-06-16"),
    "valid_age_exactly_90_days": base_row(verified_at=_iso(-90)),
    "valid_brand_whitespace": base_row(brand_names=["  A  ", "B"]),
    "valid_numeric_reg": base_row(bpom_registration_number=12345),
    "valid_generic_numeric": base_row(generic_name=555),
    "row_not_dict_none": None,
    "row_not_dict_list": [1],
    "row_not_dict_str": "x",
    "class_missing": without("drug_class"),
    "class_unknown": base_row(drug_class="Narkotika"),
    "class_none": base_row(drug_class=None),
    "class_lowercase": base_row(drug_class="bebas"),
    "class_unhashable": base_row(drug_class=["Bebas"]),
    "rx_missing": without("is_prescription_required"),
    "rx_int": base_row(is_prescription_required=0),
    "rx_none": base_row(is_prescription_required=None),
    "reg_missing": without("bpom_registration_number"),
    "reg_blank": base_row(bpom_registration_number="   "),
    "reg_none": base_row(bpom_registration_number=None),
    "expires_missing": without("registration_expires_at"),
    "expires_bad": base_row(registration_expires_at="soon"),
    "expires_none": base_row(registration_expires_at=None),
    "expires_today": base_row(registration_expires_at=FROZEN_NOW.date().isoformat()),
    "expires_past": base_row(registration_expires_at="2026-06-14"),
    "source_missing": without("source_url"),
    "source_http": base_row(source_url="http://cekbpom.pom.go.id/p"),
    "source_other_host": base_row(source_url="https://cekbpom.pom.go.id.evil.com/p"),
    "source_subdomain": base_row(source_url="https://www.cekbpom.pom.go.id/p"),
    "source_userinfo": base_row(source_url="https://user@cekbpom.pom.go.id/p"),
    "source_password": base_row(source_url="https://user:pw@cekbpom.pom.go.id/p"),
    "source_empty_userinfo_pw": base_row(source_url="https://:@cekbpom.pom.go.id/p"),
    "source_port_8443": base_row(source_url="https://cekbpom.pom.go.id:8443/p"),
    "source_port_bad": base_row(source_url="https://cekbpom.pom.go.id:bad/p"),
    "source_port_huge": base_row(source_url="https://cekbpom.pom.go.id:99999/p"),
    "source_root_only": base_row(source_url="https://cekbpom.pom.go.id/"),
    "source_no_path": base_row(source_url="https://cekbpom.pom.go.id"),
    "source_slash_slash_path": base_row(source_url="https://cekbpom.pom.go.id//"),
    "source_none": base_row(source_url=None),
    "source_bad_ipv6": base_row(source_url="https://[::1/p"),
    "clinical_missing": without("clinical_source_url"),
    "clinical_http": base_row(clinical_source_url="http://pionas.pom.go.id/x"),
    "clinical_other_host": base_row(clinical_source_url="https://pionas.pom.go.id.evil.com/x"),
    "clinical_suffix_confusion": base_row(clinical_source_url="https://evilkemkes.go.id/x"),
    "clinical_userinfo": base_row(clinical_source_url="https://u@pionas.pom.go.id/x"),
    "clinical_password": base_row(clinical_source_url="https://u:p@pionas.pom.go.id/x"),
    "clinical_port_8443": base_row(clinical_source_url="https://pionas.pom.go.id:8443/x"),
    "clinical_port_bad": base_row(clinical_source_url="https://pionas.pom.go.id:x/x"),
    "clinical_root_only": base_row(clinical_source_url="https://pionas.pom.go.id/"),
    "clinical_bad_ipv6": base_row(clinical_source_url="https://[::1/p"),
    "clinical_no_host": base_row(clinical_source_url="https:///path"),
    "verified_missing": without("verified_at"),
    "verified_bad": base_row(verified_at="kemarin"),
    "verified_none": base_row(verified_at=None),
    "verified_91_days": base_row(verified_at=_iso(-91)),
    "verified_future": base_row(verified_at=_iso(1)),
    "verified_now": base_row(verified_at=_iso(0)),
    "is_verified_false": base_row(is_verified=False),
    "is_verified_missing": without("is_verified"),
    "is_verified_int": base_row(is_verified=1),
    "is_verified_str": base_row(is_verified="true"),
    "keras_without_rx": base_row(drug_class="Keras", is_prescription_required=False),
    "id_missing": without("id"),
    "id_none": base_row(id=None),
    "id_bool": base_row(id=True),
    "id_zero": base_row(id=0),
    "id_negative": base_row(id=-1),
    "id_str": base_row(id="7"),
    "id_float": base_row(id=7.0),
    "brands_not_list": base_row(brand_names="Panadol"),
    "brands_none": base_row(brand_names=None),
    "brands_with_none": base_row(brand_names=["A", None]),
    "brands_blank": base_row(brand_names=["A", "  "]),
    "brands_int": base_row(brand_names=[1]),
    "generic_missing": without("generic_name"),
    "generic_blank": base_row(generic_name="   "),
    "generic_none": base_row(generic_name=None),
    "online_query_passthrough_nonstr": base_row(online_search_query=123),
    "failed_first_check_order_class_before_rx": base_row(drug_class="x", is_prescription_required=None),
}


def run_map(case):
    repo = SupabaseMedicineRepository(SimpleNamespace(is_configured=True))
    with frozen_time():
        try:
            return {"ok": repr(repo._map_row_to_entity(MAP_CASES[case]))}
        except Exception as exc:  # noqa: BLE001
            return {"error": [type(exc).__name__, str(exc)]}


# ---- repository public methods through a fake PostgREST client --------------------------------------
class FakeSupabase:
    def __init__(self, responses, configured=True):
        self.responses, self.calls, self.is_configured = list(responses), [], configured

    async def get(self, table, params=None):
        self.calls.append([table, params])
        value = self.responses.pop(0)
        if isinstance(value, Exception):
            raise value
        return value


REPO_CASES = {
    "search_ok": ("search_by_keyword", ("  paracetamol ", 5), [[base_row()]]),
    "search_limit_clamp_low": ("search_by_keyword", ("x", -4), [[base_row(), base_row(id=8)]]),
    "search_limit_clamp_high": ("search_by_keyword", ("x", 500), [[base_row()] * 3]),
    "search_ilike_fallback": ("search_by_keyword", ("para", 10), [[], [base_row()]]),
    "search_ilike_skipped_short": ("search_by_keyword", ("p", 10), [[]]),
    "search_skips_unverified_and_stale": ("search_by_keyword", ("a", 10), [[
        base_row(is_verified=False), base_row(id=2, verified_at=_iso(-100)),
        base_row(id=3, registration_expires_at="2026-06-01"), base_row(id=4)]]),
    "search_corrupt_row_raises": ("search_by_keyword", ("a", 10), [[base_row(source_url="http://x/y")]]),
    "search_rows_not_list": ("search_by_keyword", ("a", 10), [{"a": 1}]),
    "search_row_not_dict": ("search_by_keyword", ("a", 10), [[base_row(), 5]]),
    "search_client_error": ("search_by_keyword", ("a", 10), [RuntimeError("db")]),
    "search_blank": ("search_by_keyword", ("   ", 10), []),
    "search_too_long": ("search_by_keyword", ("a" * 201, 10), []),
    "search_unconfigured": ("search_by_keyword", ("a", 10), "unconfigured"),
    "list_ok": ("list_verified", (3,), [[base_row(), base_row(id=2)]]),
    "list_error": ("list_verified", (3,), [ValueError("x")]),
    "get_by_id_ok": ("get_by_id", (7,), [[base_row()]]),
    "get_by_id_none": ("get_by_id", (7,), [[]]),
    "get_by_id_two": ("get_by_id", (7,), [[base_row(), base_row(id=8)]]),
    "get_by_id_bad_row": ("get_by_id", (7,), [[base_row(id=-1)]]),
    "category_ok": ("get_by_category", ("Keras", 1), [[base_row(drug_class="Keras", is_prescription_required=True), base_row(id=9)]]),
    "category_error": ("get_by_category", ("Keras", 1), [OSError("x")]),
}


def run_repo(case):
    method, args, responses = REPO_CASES[case]
    unconfigured = responses == "unconfigured"
    client = FakeSupabase([] if unconfigured else responses, configured=not unconfigured)
    repo = SupabaseMedicineRepository(client)
    with frozen_time(), capture("healty.supabase_medicine_repo") as logs:
        try:
            outcome = {"ok": repr(asyncio.run(getattr(repo, method)(*args)))}
        except Exception as exc:  # noqa: BLE001
            cause = exc.__cause__
            outcome = {"error": [type(exc).__name__, str(exc), type(cause).__name__ if cause else None]}
    outcome["calls"] = client.calls
    outcome["logs"] = logs
    return outcome


# ---- OpenFDA ----------------------------------------------------------------------------------------------
def fda_row(**over):
    row = {
        "openfda": {"generic_name": ["ibuprofen"], "brand_name": ["advil", "MOTRIN", "  ", 5, "nuprin"],
                    "product_type": ["HUMAN OTC DRUG LABEL"], "spl_set_id": ["abc-123 /x"]},
        "indications_and_usage": ["Untuk meredakan   nyeri\n dan demam."],
        "dosage_and_administration": ["1 tablet setiap 6 jam"],
        "warnings": ["Jangan melebihi dosis."],
    }
    row.update(over)
    return row


LONG = ("kata " * 200).strip()
FDA_CASES = {
    "full_otc": fda_row(),
    "rx": fda_row(openfda={"generic_name": ["amoxicillin"], "product_type": ["HUMAN PRESCRIPTION DRUG LABEL"]}),
    "product_type_mixed": fda_row(openfda={"generic_name": ["x"], "product_type": ["otc", 3, "Prescription"]}),
    "product_type_none": fda_row(openfda={"generic_name": ["x"]}),
    "product_type_empty_list": fda_row(openfda={"generic_name": ["x"], "product_type": []}),
    "row_none": None,
    "row_list": [],
    "openfda_missing": {"warnings": ["x"]},
    "openfda_not_dict": {"openfda": "x"},
    "generic_empty_list": fda_row(openfda={"generic_name": [], "substance_name": ["Zinc Oxide"]}),
    "generic_falls_to_substance": fda_row(openfda={"substance_name": ["zinc OXIDE"]}),
    "generic_not_list": fda_row(openfda={"generic_name": "ibuprofen"}),
    "generic_blank_first": fda_row(openfda={"generic_name": ["   "], "substance_name": ["x"]}),
    "generic_nonstring_first": fda_row(openfda={"generic_name": [42]}),
    "generic_title_case": fda_row(openfda={"generic_name": ["acetaminophen AND codeine"]}),
    "brand_not_list": fda_row(openfda={"generic_name": ["x"], "brand_name": "Advil"}),
    "brand_cap_six": fda_row(openfda={"generic_name": ["x"], "brand_name": [f"b{i}" for i in range(9)]}),
    "brand_cap_after_filter": fda_row(openfda={"generic_name": ["x"], "brand_name": ["", " ", None] + [f"b{i}" for i in range(8)]}),
    "indication_string": fda_row(indications_and_usage="  teks   tunggal "),
    "indication_missing": {k: v for k, v in fda_row().items() if k != "indications_and_usage"},
    "indication_not_text": fda_row(indications_and_usage=12),
    "indication_list_with_nonstr": fda_row(indications_and_usage=["a", 1, "b"]),
    "indication_long_truncated": fda_row(indications_and_usage=[LONG]),
    "indication_exactly_420": fda_row(indications_and_usage=["a" * 420]),
    "indication_long_no_space": fda_row(indications_and_usage=["a" * 500]),
    "dosage_long_truncated": fda_row(dosage_and_administration=[LONG]),
    "warning_boxed_first": fda_row(boxed_warning=["PERINGATAN KOTAK"], warnings=["w"]),
    "warning_warnings_fallback": fda_row(boxed_warning=[], warnings=["w2"]),
    "warning_cautions_fallback": {"openfda": {"generic_name": ["x"]}, "warnings_and_cautions": ["hati-hati"]},
    "warning_long_truncated": fda_row(warnings=[LONG]),
    "warning_none": {"openfda": {"generic_name": ["x"]}},
    "warning_blank": {"openfda": {"generic_name": ["x"]}, "warnings": ["   "]},
    "set_id_missing": fda_row(openfda={"generic_name": ["x"]}),
    "set_id_empty": fda_row(openfda={"generic_name": ["x"], "spl_set_id": []}),
    "set_id_nonstring": fda_row(openfda={"generic_name": ["x"], "spl_set_id": [5]}),
    "set_id_not_list": fda_row(openfda={"generic_name": ["x"], "spl_set_id": "abc"}),
    "set_id_needs_quoting": fda_row(openfda={"generic_name": ["x"], "spl_set_id": ["  a b/c&d=é  "]}),
    "set_id_blank_string": fda_row(openfda={"generic_name": ["x"], "spl_set_id": ["  "]}),
}
CLEAN_TEXT_CASES = [(None, 400), ("a  b\n c", 400), (["x", 1, "y"], 400), (("t",), 400), ("abc def ghi jkl", 9),
                    ("abcdefghijkl", 5), ("ab cd", 5), ("", 3), (["  "], 3), ("x y", 1), ("hello world foo", 11)]


def run_fda_row(case):
    try:
        return {"ok": repr(OpenFdaMedicineClient._map_openfda_row(FDA_CASES[case]))}
    except Exception as exc:  # noqa: BLE001
        return {"error": [type(exc).__name__, str(exc)]}


def run_clean_text():
    return [[repr(v), n, _clean_text(v, n)] for v, n in CLEAN_TEXT_CASES]


class FdaResp:
    def __init__(self, status=200, payload=None, json_exc=None, status_exc=None):
        self.status_code, self.payload, self.json_exc, self.status_exc = status, payload, json_exc, status_exc

    def raise_for_status(self):
        if self.status_exc:
            raise self.status_exc

    def json(self):
        if self.json_exc:
            raise self.json_exc
        return self.payload


class FdaClient:
    def __init__(self, log, queue, timeout):
        self.log, self.queue, self.timeout = log, queue, timeout

    async def __aenter__(self):
        self.log.append(["enter", self.timeout])
        return self

    async def __aexit__(self, *exc):
        return False

    async def get(self, url, params=None, headers=None):
        self.log.append(["get", url, params, headers])
        value = self.queue.pop(0)
        if isinstance(value, Exception):
            raise value
        return value


def _results(*rows):
    return FdaResp(payload={"results": list(rows)})


def _rx(groups):
    return FdaResp(payload={"drugGroup": {"conceptGroup": groups}})


FDA_SEARCH_CASES = {
    "openfda_hit_dedupes": ("Ibu Profen", 10, [_results(fda_row(), fda_row(), {"junk": 1},
                                                           fda_row(openfda={"generic_name": ["IBUPROFEN"]}),
                                                           fda_row(openfda={"generic_name": ["aspirin"]}))]),
    "query_quote_cleaning": ('a"b\\\\c "x"', 3, [_results(fda_row())]),
    "query_empty_after_clean": ('"" \\', 3, []),
    "query_blank": ("   ", 3, []),
    "limit_clamped_high": ("x", 99, [_results(fda_row())]),
    "limit_clamped_low": ("x", 0, [_results(fda_row())]),
    "openfda_404_falls_to_rxnav": ("x", 5, [FdaResp(status=404), _rx([{"conceptProperties": [{"name": "Zinc", "rxcui": "1 2"}]}])]),
    "openfda_http_error_falls_to_rxnav": ("x", 5, [httpx.ConnectError("no"), _rx([])]),
    "openfda_status_error": ("x", 5, [FdaResp(status=500, status_exc=httpx.HTTPStatusError("e", request=None, response=None)), _rx([])]),
    "openfda_bad_json": ("x", 5, [FdaResp(json_exc=ValueError("j")), _rx([])]),
    "openfda_results_not_list": ("x", 5, [FdaResp(payload={"results": "x"}), _rx([])]),
    "openfda_all_rows_invalid": ("x", 5, [_results(None, {"openfda": {}}), _rx([])]),
    "openfda_empty_results": ("x", 5, [_results(), _rx([{"conceptProperties": [{"name": "A"}]}])]),
    "rxnav_full": ("aspirin", 5, [_results(), _rx([
        "bad", {"conceptProperties": "no"},
        {"conceptProperties": [{"name": " Aspirin 81 ", "rxcui": " 243670 "}, {"name": "aspirin 81"}, "x",
                               {"name": "", "rxcui": "9"}, {"name": "B", "rxcui": ""}, {"name": "C"}, {"name": "D"}]},
        {"conceptProperties": [{"name": "E"}]}])]),
    "rxnav_limit_stop": ("aspirin", 1, [_results(), _rx([{"conceptProperties": [{"name": "A"}, {"name": "B"}]}])]),
    "rxnav_http_error": ("x", 5, [_results(), httpx.ReadTimeout("t")]),
    "rxnav_bad_json": ("x", 5, [_results(), FdaResp(json_exc=ValueError("j"))]),
    "rxnav_group_not_dict": ("x", 5, [_results(), FdaResp(payload={"drugGroup": "x"})]),
    "rxnav_groups_not_list": ("x", 5, [_results(), FdaResp(payload={"drugGroup": {"conceptGroup": {}}})]),
    "rxnav_special_name": ("x", 5, [_results(), _rx([{"conceptProperties": [{"name": "Obat & Flu / Anak", "rxcui": "a b&c/é"}]}])]),
}


def run_fda_search(case, timeout=None):
    query, limit, queue = FDA_SEARCH_CASES[case]
    queue = list(queue)
    log = []
    client = OpenFdaMedicineClient() if timeout is None else OpenFdaMedicineClient(timeout)
    target = "app.infrastructure.external.openfda_medicine_client.httpx.AsyncClient"
    with capture("healty.openfda_medicine_client") as logs, patch(
            target, side_effect=lambda timeout=None: FdaClient(log, queue, timeout)):
        try:
            outcome = {"ok": repr(asyncio.run(client.search_medicines(query, limit)))}
        except Exception as exc:  # noqa: BLE001
            outcome = {"error": [type(exc).__name__, str(exc)]}
    outcome["calls"] = log
    outcome["logs"] = logs
    return outcome

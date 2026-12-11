"""Scenario harness for FindNearbyFacilitiesUseCase and its BPOM link generation (Task 10).

Every collaborator (facility repo, OSM gateway, medicine repo) appends to one ordered call log with
its full arguments. Whole output objects are pinned via repr (frozen dataclasses), together with
the log records emitted by the use case.
"""

import asyncio
import logging

from app.application.dtos.radar_dtos import RadarQueryInput
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.domain.entities.facility import FacilityType, HealthcareFacility
from app.domain.entities.medicine import DrugClass, Medicine

LAT, LON = -6.2, 106.8
KEMENKES = "Terverifikasi Kemenkes; https://data.kemkes.go.id/f/1"
OSM = "OpenStreetMap (data komunitas; periksa ulang informasi penting)"
KM = 1 / 111.19493  # degrees of latitude per km (approx.)


def fac(fid, name, dlat_km=0.0, dlon_km=0.0, ftype=FacilityType.HOSPITAL, h24=None, er=None, source=KEMENKES,
        phone="021-555 0100", city="Jakarta"):
    return HealthcareFacility(
        id=fid, name=name, type=ftype, is_24_hours=h24, has_emergency_room=er, phone_number=phone,
        address=f"Alamat {fid}", latitude=LAT + dlat_km * KM, longitude=LON + dlon_km * KM, city=city, source=source)


def med(mid, generic, brands=(), cls=DrugClass.BEBAS, rx=False, reg="DBL1", url="https://cekbpom.pom.go.id/p/1"):
    return Medicine(
        id=mid, generic_name=generic, brand_names=list(brands), drug_class=cls, indication="", standard_dosage="",
        contraindications=None, warnings="w", online_search_query=None, is_prescription_required=rx,
        bpom_registration_number=reg, source_url=url, verified_at="2026-06-01T00:00:00+00:00",
        registration_expires_at="2027-01-01")


class Facilities:
    def __init__(self, log, result):
        self.log, self.result = log, result

    async def find_facilities(self, *args):
        self.log.append(["repo.find_facilities", list(args)])
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


class Osm:
    def __init__(self, log, result):
        self.log, self.result = log, result

    async def search_nearby(self, *args):
        self.log.append(["osm.search_nearby", list(args)])
        if isinstance(self.result, Exception):
            raise self.result
        return self.result


class Medicines:
    def __init__(self, log, catalog):
        self.log, self.catalog = log, catalog

    async def search_by_keyword(self, query, limit=10):
        self.log.append(["medicine.search_by_keyword", query, limit])
        result = self.catalog.get(query, [])
        if isinstance(result, Exception):
            raise result
        return result


class _Records(logging.Handler):
    def __init__(self):
        super().__init__(logging.DEBUG)
        self.records = []

    def emit(self, record):
        self.records.append([record.name, record.levelname, record.getMessage()])


def _outcome(fn, handler_names=("healty.find_nearby_facilities",)):
    handler = _Records()
    loggers = [logging.getLogger(n) for n in handler_names]
    for lg in loggers:
        lg.addHandler(handler)
        lg.setLevel(logging.DEBUG)
    try:
        try:
            result = {"ok": repr(fn())}
        except Exception as exc:  # noqa: BLE001
            cause = exc.__cause__
            result = {"error": [type(exc).__name__, str(exc), type(cause).__name__ if cause else None,
                                str(cause) if cause else None]}
    finally:
        for lg in loggers:
            lg.removeHandler(handler)
    result["logs"] = handler.records
    return result


def _inp(**kw):
    kw.setdefault("latitude", LAT)
    kw.setdefault("longitude", LON)
    return RadarQueryInput(**kw)


def _run_execute(inp, local, osm, catalog=None, with_medicine_repo=True):
    log = []
    uc = FindNearbyFacilitiesUseCase(
        Facilities(log, local), Osm(log, osm), Medicines(log, catalog or {}) if with_medicine_repo else None)
    out = _outcome(lambda: asyncio.run(uc.execute(inp)))
    out["calls"] = log
    return out


# ---- facility fixtures -------------------------------------------------------------------------
def _mix():
    return [
        fac("k1", "RS Pusat", 3.0, 0, h24=True, er=True),
        fac("k2", "RS Jauh", 8.0, 0, h24=True, er=True),
        fac("k3", "Klinik Dekat", 0.5, 0, ftype=FacilityType.CLINIC, h24=False, er=False),
        fac("k4", "RS Tanpa IGD", 1.0, 0, h24=True, er=None),
        fac("k5", "Apotek 24", 2.0, 0, ftype=FacilityType.PHARMACY, h24=True, er=None),
    ]


def _osm_mix():
    return [
        fac("osm-1", "RS Pusat", 3.0, 0.01, h24=True, er=True, source=OSM),  # duplicate of k1 (<100 m)
        fac("osm-2", "RS Pusat", 3.0, 1.0, h24=True, er=True, source=OSM),  # same name, 1 km away
        fac("osm-3", "Puskesmas Kita", 0.2, 0, ftype=FacilityType.PUSKESMAS, h24=True, er=True, source=OSM),
        fac("osm-4", "RS. Pusat!", 3.0, 0.02, h24=None, er=None, source=OSM),  # punctuation dup of k1
    ]


def _ties():
    return [
        fac("t-b", "Beta", 2.0, 0), fac("t-a", "Alpha", 0, 2.0), fac("t-c", "Gamma", -2.0, 0),
        fac("t-d", "Delta", 0.0, -2.0), fac("t-same-1", "Same One", 1.0, 0), fac("t-same-2", "Same Two", 1.0, 0),
    ]


def _osm_ties():
    return [fac("o-1", "OSM Tie One", 1.0, 0, source=OSM), fac("o-2", "OSM Tie Two", 1.0, 0, source=OSM),
            fac("o-3", "OSM Far", 0.4, 0, source=OSM)]


ERR = RuntimeError("down")





SCENARIOS = {
    # --- validation (before any collaborator call)
    "type_unknown": lambda: _run_execute(_inp(facility_type="spa"), [], []),
    "type_upper": lambda: _run_execute(_inp(facility_type="HOSPITAL"), [], []),
    "type_pharmacy": lambda: _run_execute(_inp(facility_type="pharmacy"), [], []),
    "type_empty": lambda: _run_execute(_inp(facility_type=""), [], []),
    "lat_nan": lambda: _run_execute(_inp(latitude=float("nan")), [], []),
    "lat_inf": lambda: _run_execute(_inp(latitude=float("inf")), [], []),
    "lat_91": lambda: _run_execute(_inp(latitude=91.0), [], []),
    "lat_neg91": lambda: _run_execute(_inp(latitude=-90.5), [], []),
    "lat_90_ok": lambda: _run_execute(_inp(latitude=90.0), [], []),
    "lon_nan": lambda: _run_execute(_inp(longitude=float("nan")), [], []),
    "lon_181": lambda: _run_execute(_inp(longitude=181.0), [], []),
    "lon_neg180_ok": lambda: _run_execute(_inp(longitude=-180.0), [], []),
    "radius_nan": lambda: _run_execute(_inp(radius_km=float("nan")), [], []),
    "radius_inf": lambda: _run_execute(_inp(radius_km=float("inf")), [], []),
    "radius_049": lambda: _run_execute(_inp(radius_km=0.49), [], []),
    "radius_05_ok": lambda: _run_execute(_inp(radius_km=0.5), [], []),
    "radius_50_ok": lambda: _run_execute(_inp(radius_km=50), [], []),
    "radius_5001": lambda: _run_execute(_inp(radius_km=50.01), [], []),
    "radius_meters_trunc": lambda: _run_execute(_inp(radius_km=1.2345), [], []),
    "type_passed_through": lambda: _run_execute(_inp(facility_type="Clinic"), [], []),
    # --- provider outcomes
    "both_ok_mix": lambda: _run_execute(_inp(radius_km=10), _mix(), _osm_mix()),
    "local_only": lambda: _run_execute(_inp(radius_km=10), _mix(), []),
    "both_empty": lambda: _run_execute(_inp(), [], []),
    "fallback_osm_when_local_empty": lambda: _run_execute(_inp(radius_km=10), [], _osm_mix()),
    "local_fails_osm_ok": lambda: _run_execute(_inp(radius_km=10), ERR, _osm_mix()),
    "local_ok_osm_fails": lambda: _run_execute(_inp(radius_km=10), _mix(), ERR),
    "local_nonlist_osm_ok": lambda: _run_execute(_inp(radius_km=10), None, _osm_mix()),
    "local_ok_osm_nonlist": lambda: _run_execute(_inp(radius_km=10), _mix(), "oops"),
    "local_empty_osm_fails": lambda: _run_execute(_inp(), [], ERR),
    "local_fails_osm_empty": lambda: _run_execute(_inp(), ERR, []),
    "both_fail": lambda: _run_execute(_inp(), ValueError("a"), ERR),
    "both_nonlist": lambda: _run_execute(_inp(), None, {"x": 1}),
    "local_nonlist_osm_fails": lambda: _run_execute(_inp(), None, ERR),
    # --- filtering / ordering
    "radius_filter_small": lambda: _run_execute(_inp(radius_km=2.5), _mix(), _osm_mix()),
    "radius_boundary_inclusive": lambda: _run_execute(_inp(radius_km=3.0), _mix(), []),
    "only_open_24h": lambda: _run_execute(_inp(radius_km=10, only_open_24h=True), _mix(), _osm_mix()),
    "only_emergency": lambda: _run_execute(_inp(radius_km=10, only_emergency=True), _mix(), _osm_mix()),
    "only_emergency_and_24h": lambda: _run_execute(
        _inp(radius_km=10, only_emergency=True, only_open_24h=True), _mix(), _osm_mix()),
    "ties_local": lambda: _run_execute(_inp(radius_km=10), _ties(), []),
    "ties_reverse_input": lambda: _run_execute(_inp(radius_km=10), list(reversed(_ties())), []),
    "ties_local_then_osm": lambda: _run_execute(_inp(radius_km=10), _ties()[:3], _osm_ties()),
    "ties_osm_only": lambda: _run_execute(_inp(radius_km=10), [], _osm_ties()),
    "emergency_not_nearest_overall": lambda: _run_execute(
        _inp(radius_km=10), [fac("e1", "Dekat Bukan IGD", 0.3, 0, h24=True, er=False),
                            fac("e2", "IGD 24", 4.0, 0, h24=True, er=True),
                            fac("e3", "IGD 24 Jauh", 6.0, 0, h24=True, er=True)], []),
    "emergency_requires_official_source": lambda: _run_execute(
        _inp(radius_km=10), [], [fac("o1", "RS Komunitas", 1.0, 0, h24=True, er=True, source=OSM)]),
    "emergency_requires_both_flags": lambda: _run_execute(
        _inp(radius_km=10), [fac("e1", "IGD tidak 24", 1.0, 0, h24=False, er=True),
                            fac("e2", "24 tanpa IGD", 2.0, 0, h24=True, er=False)], []),
    "dedupe_boundary_100m": lambda: _run_execute(
        _inp(radius_km=10), [fac("a", "Klinik Sama", 1.0, 0)],
        [fac("osm-b", "Klinik Sama", 1.0 + 0.09, 0, source=OSM), fac("osm-c", "klinik   sama", 1.0 + 0.2, 0, source=OSM)]),
    "dedupe_chain_osm_vs_osm": lambda: _run_execute(
        _inp(radius_km=10), [], [fac("osm-1", "Sama", 1.0, 0, source=OSM), fac("osm-2", "SAMA", 1.0, 0.01, source=OSM)]),
    "dedupe_local_not_deduped": lambda: _run_execute(
        _inp(radius_km=10), [fac("a", "Kembar", 1.0, 0), fac("b", "Kembar", 1.0, 0)], []),
    "dto_fields_phone_variants": lambda: _run_execute(
        _inp(radius_km=10), [fac("p1", "Tel Valid", 1.0, 0, phone="+62 21 555-0100"),
                            fac("p2", "Tel Rusak", 2.0, 0, phone="javascript:119"),
                            fac("p3", "Tanpa Telp", 3.0, 0, phone=None, city=None)], []),
    # --- medicines through execute
    "keywords_none_skips_repo": lambda: _run_execute(_inp(medicine_keywords=None), [], ERR_OK()),
    "keywords_empty_list_skips_repo": lambda: _run_execute(_inp(medicine_keywords=[]), [], ERR_OK()),
    "keywords_after_facilities": lambda: _run_execute(
        _inp(radius_km=10, medicine_keywords=["Paracetamol"]), _mix(), [],
        {"Paracetamol": [med(1, "Paracetamol", ["Panadol"])]}),
    "keywords_no_medicine_repo": lambda: _run_execute(
        _inp(medicine_keywords=["Paracetamol"]), [], ERR_OK(), with_medicine_repo=False),
}


def ERR_OK():
    return [fac("only", "Satu-satunya", 1.0, 0, source=OSM)]


# ---- BPOM links --------------------------------------------------------------------------------
PARA = med(1, "Paracetamol", ["Panadol", "Sanmol 500 mg"])
IBU = med(2, "Ibuprofen", ["Proris"], cls=DrugClass.BEBAS_TERBATAS)
AMOX = med(3, "Amoksisilin", ["Amoxan"], cls=DrugClass.KERAS, rx=True, reg="GKL9")
KERAS_NO_RX = med(4, "Obat Keras Salah", [], cls=DrugClass.KERAS, rx=False)
BEBAS_RX = med(5, "Bebas Resep", [], cls=DrugClass.BEBAS, rx=True)
SLASH = med(6, "Amoksisilin/Klavulanat", ["Augmentin"], cls=DrugClass.KERAS, rx=True)
AMP = med(7, "Obat Batuk & Flu", ["B&F"])
JAMU = med(8, "Kunyit Asam", ["Jamu Kunyit-Asam"], cls=DrugClass.HERBAL)
CATALOG = {
    "Paracetamol": [PARA], "paracetamol 500 mg": [PARA], "Panadol": [PARA], "Sanmol": [PARA, IBU],
    "Ibuprofen 400 mg": [IBU], "Amoksisilin": [AMOX], "Obat Keras Salah": [KERAS_NO_RX],
    "Bebas Resep": [BEBAS_RX], "Amoksisilin/Klavulanat": [SLASH], "amoksisilin klavulanat": [SLASH],
    "Obat Batuk & Flu": [AMP], "obat batuk flu": [AMP], "Kunyit Asam": [JAMU],
    "Campur": [PARA, IBU],
    "Campur Sama": [med(9, "Campur Sama", [], cls=DrugClass.BEBAS), med(14, "Campur Sama", [], cls=DrugClass.KERAS, rx=True)],
    "Beda Rx": [med(15, "Beda Rx", [], cls=DrugClass.BEBAS, rx=False), med(16, "Beda Rx", [], cls=DrugClass.BEBAS, rx=True)],
    "Tiga Golongan": [med(17, "Tiga Golongan"), med(18, "Tiga Golongan", cls=DrugClass.HERBAL),
                      med(19, "Tiga Golongan", cls=DrugClass.KERAS, rx=True)],
    "Dua Kembar": [med(10, "Dua Kembar", ["X"]), med(20, "Dua Kembar", ["Y"], reg="DBL2")],
    "Salah": ERR, "Kosong": [], "5 mg": [PARA], "PARACETAMOL  ": [PARA],
    "Brand Plus": [med(11, "Generik A", ["Brand  Plus (500 mg)"])],
    "Beda Nama": [IBU],
}
BPOM_CASES = {
    "single_verified": ["Paracetamol"],
    "spaces_stripped_and_dosage": ["  paracetamol 500 mg  "],
    "uppercase_dedupe": ["PARACETAMOL", "paracetamol", "Paracetamol "],
    "empty_and_whitespace": ["", "   ", "\t\n", "Paracetamol"],
    "only_empty": ["", "  "],
    "brand_match": ["Panadol"],
    "brand_with_dosage_in_name": ["Sanmol"],
    "ambiguous_classes": ["Campur Sama"],
    "ambiguous_rx_flag": ["Beda Rx"],
    "ambiguous_three_classes": ["Tiga Golongan"],
    "non_matching_candidates_ignored": ["Campur"],
    "same_class_two_matches": ["Dua Kembar"],
    "mixed_match_nonmatch": ["Sanmol"],
    "no_match_unrelated": ["Beda Nama"],
    "slash_name": ["Amoksisilin/Klavulanat"],
    "slash_normalizes_to_space": ["amoksisilin klavulanat"],
    "ampersand_name": ["Obat Batuk & Flu"],
    "ampersand_normalized": ["obat batuk flu"],
    "indonesian_herbal": ["Kunyit Asam"],
    "indonesian_chars_unknown": ["Jamu Pegal Linu Ibu-ibu Pasar Baru", "Obat Sakit Gigi untuk Anak Kecil"],
    "unicode_name": ["Obät Spéciäl µg 5 µg"],
    "keras_prescription": ["Amoksisilin"],
    "keras_without_rx_flag": ["Obat Keras Salah"],
    "bebas_with_rx_flag": ["Bebas Resep"],
    "repo_error": ["Salah"],
    "repo_error_then_ok": ["Salah", "Paracetamol"],
    "empty_catalog": ["Kosong"],
    "dosage_only_query": ["5 mg"],
    "query_normalizes_empty": ["%%%"],
    "url_like_name": ["http://evil.example/?q=a b&c=d#x"],
    "very_long_name": ["Paracetamol " * 30],
    "brand_normalized": ["Brand Plus"],
    "order_preserved": ["Ibuprofen 400 mg", "Paracetamol", "Amoksisilin", "Tidak Ada"],
}
NORMALIZE_INPUTS = [
    "Paracetamol 500 mg", "  Sanmol 500MG ", "Vitamin C 1.000,5 mg", "Obat 5%", "ibu µg 5 µg", "A/B & C",
    "Jamu-Jamu (Tradisional)", "", "   ", "%%%", "Ünïcödé", "ABC 12 ML sirup", "10 IU", "Zinc 20 meq tablet",
    "Obat 5 g dan 5g", "x 1,5 mcg", "Kata5mg", "Vit 5%c", "Obat 5%",
]


def run_bpom(case):
    log = []
    uc = FindNearbyFacilitiesUseCase(Facilities(log, []), Osm(log, []), Medicines(log, CATALOG))
    out = _outcome(lambda: asyncio.run(uc._generate_bpom_medicine_links(BPOM_CASES[case])))
    out["calls"] = log
    return out


def run_bpom_no_repo():
    uc = FindNearbyFacilitiesUseCase(None, None, None)
    return _outcome(lambda: asyncio.run(uc._generate_bpom_medicine_links(["Paracetamol", "", "Ibu"])))


def run_normalize():
    return {value: FindNearbyFacilitiesUseCase._normalize_medicine_name(value) for value in NORMALIZE_INPUTS}


def run_merge(local, osm):
    uc = FindNearbyFacilitiesUseCase(None, None)
    return [f.id for f in uc._merge_and_deduplicate(local, osm)]

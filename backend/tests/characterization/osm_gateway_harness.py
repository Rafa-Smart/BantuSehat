"""Scenario harness for OsmOverpassGateway (Task 10).

_parse_elements is fed single elements and a realistic multi-element Overpass response; the whole
facility list is pinned via repr. search_nearby is run with httpx.AsyncClient replaced by a
recorder (patched at the same path as the pre-existing tests) so URL, form data, headers and
timeout of every attempt are pinned.
"""

import asyncio
import logging
from types import SimpleNamespace
from unittest.mock import patch

import httpx

from app.domain.entities.facility import FacilityType
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway

PATCH = "app.infrastructure.spatial.osm_overpass_gateway.httpx.AsyncClient"
SERVERS_PATCH = "app.infrastructure.spatial.osm_overpass_gateway.OVERPASS_SERVERS"
# Golden transport mengunci dua mirror pertama; mirror tambahan diuji di test_overpass_mirror_breaker.py.
PINNED_SERVERS = [
    ("https://maps.vk.com/osm/tools/overpass/api/interpreter", "GET"),
    ("https://overpass.private.coffee/api/interpreter", "POST"),
]


def node(i=1, name="Apotek Sehat", amenity="pharmacy", lat=-6.2, lon=106.8, **tags):
    return {"type": "node", "id": i, "lat": lat, "lon": lon, "tags": {"name": name, "amenity": amenity, **tags}}


def way(i=2, name="RS Harapan", amenity="hospital", clat=-6.21, clon=106.81, **tags):
    return {"type": "way", "id": i, "center": {"lat": clat, "lon": clon}, "tags": {"name": name, "amenity": amenity, **tags}}


SAMPLE_RESPONSE = [
    node(101, "Apotek K-24 Menteng", "pharmacy", opening_hours="24/7", phone="+62 21 3190 0000",
         **{"addr:street": "Jl. Menteng Raya", "addr:housenumber": "10", "addr:city": "Jakarta Pusat"}),
    way(202, "RSUD Cempaka Putih", "hospital", emergency="yes", opening_hours="Mo-Su 00:00-24:00",
        **{"contact:phone": " 021-4244-0000 ", "addr:street": "Jl. Cempaka", "addr:subdistrict": "Cempaka Putih"}),
    {"type": "relation", "id": 303, "center": {"lat": -6.19, "lon": 106.79},
     "tags": {"name": "Puskesmas Kecamatan Gambir", "amenity": "clinic", "emergency": "designated", "24_7": "yes"}},
    node(404, "Klinik Pratama Sehat", "clinic", opening_hours="off", emergency="no", **{"addr:housenumber": "5"}),
    node(505, "  Klinik Bersih  ", "Clinic ", lat=-6.2051234, lon=106.8049876),
    node(606, "Toko Obat", "dentist"),
    node(707, "Tanpa Alamat", "hospital", lat=-6.123456, lon=106.987654, **{"24_7": "no"}),
    {"type": "node", "id": 808, "lat": -6.2, "lon": 106.8, "tags": {"amenity": "pharmacy"}},
]

# (label, elements list)
PARSE_CASES = {
    "sample_response": SAMPLE_RESPONSE,
    "empty": [],
    "non_dict_elements": [None, 5, "x", [], node(1)],
    "tags_missing": [{"id": 1, "lat": 1, "lon": 1}],
    "tags_not_dict": [{"id": 1, "lat": 1, "lon": 1, "tags": []}],
    "id_bool": [{**node(1), "id": True}],
    "id_str": [{**node(1), "id": "5"}],
    "id_zero": [{**node(1), "id": 0}],
    "id_negative": [{**node(1), "id": -3}],
    "id_float": [{**node(1), "id": 5.0}],
    "id_missing": [{k: v for k, v in node(1).items() if k != "id"}],
    "name_missing": [{**node(1), "tags": {"amenity": "pharmacy"}}],
    "name_blank": [node(1, "   ")],
    "name_not_str": [node(1, 123)],
    "name_stripped": [node(1, "  Apotek Spasi  ")],
    "lat_lon_node": [node(1, lat=-6.5, lon=107.0)],
    "center_fallback": [way(1)],
    "center_not_dict": [{**way(1), "center": "x", "lat": -6.0, "lon": 106.0}],
    "center_not_dict_no_coords": [{**way(1), "center": "x"}],
    "lat_from_node_lon_from_center": [{**way(1), "lat": -6.0}],
    "lon_from_node_lat_from_center": [{**way(1), "lon": 106.0}],
    "lat_bool": [{**node(1), "lat": True}],
    "lon_bool": [{**node(1), "lon": True}],
    "lat_str": [{**node(1), "lat": "-6.2"}],
    "lon_str": [{**node(1), "lon": "106.8"}],
    "lat_none_no_center": [{**node(1), "lat": None}],
    "lat_out_of_range": [node(1, lat=91.0), node(2, lat=-91.0)],
    "lon_out_of_range": [node(1, lon=181.0), node(2, lon=-181.0)],
    "lat_lon_boundaries": [node(1, lat=90, lon=180), node(2, lat=-90, lon=-180)],
    "int_coords": [node(1, lat=-6, lon=107)],
    "amenity_missing": [{**node(1), "tags": {"name": "X"}}],
    "amenity_not_str": [node(1, amenity=5)],
    "amenity_case_space": [node(1, amenity=" PHARMACY "), node(2, amenity="Hospital"), node(3, amenity=" clinic")],
    "amenity_unknown": [node(1, amenity="doctors")],
    "puskesmas_name": [node(1, "UPTD PUSKESMAS Cilandak", "clinic"), node(2, "Klinik Puskesmas Baru", "clinic"),
                       node(3, "Puskesmas Apotek", "pharmacy"), node(4, "Puskesmas RS", "hospital")],
    "hours_24_7_in_string": [node(1, opening_hours="Mo-Su 24/7"), node(2, opening_hours="  24/7  ")],
    "hours_24_7_tag_yes": [node(1, **{"24_7": " YES "})],
    "hours_off": [node(1, opening_hours=" OFF ")],
    "hours_24_7_tag_no": [node(1, **{"24_7": "No"})],
    "hours_precedence": [node(1, opening_hours="off", **{"24_7": "yes"}), node(2, opening_hours="24/7", **{"24_7": "no"}),
                         node(3, opening_hours="off", **{"24_7": "no"})],
    "hours_other": [node(1, opening_hours="Mo-Fr 08:00-17:00"), node(2, opening_hours=""), node(3, opening_hours=None),
                    node(4, opening_hours=0), node(5, **{"24_7": "maybe"})],
    "emergency_values": [node(i, emergency=v) for i, v in enumerate(
        ["yes", "YES", " designated ", "no", "No", "maybe", "", None, 1, True, False], start=1)],
    "phone_variants": [node(1, phone="  +62 811 ", **{"contact:phone": "other"}), node(2, phone="   ", **{"contact:phone": "123"}),
                       node(3, phone=123, **{"contact:phone": " 021 "}), node(4, phone=None), node(5)],
    "address_variants": [
        node(1, **{"addr:street": "Jl. A"}),
        node(2, **{"addr:housenumber": "7"}),
        node(3, **{"addr:city": "Bandung", "addr:subdistrict": "X"}),
        node(4, **{"addr:subdistrict": "Coblong"}),
        node(5, **{"addr:street": "  ", "addr:housenumber": 5, "addr:city": " "}),
        node(6, **{"addr:street": "Jl. B", "addr:housenumber": "1", "addr:city": "Bogor"}),
        node(7, lat=-6.123449, lon=106.123451),
        node(8, lat=-6.0, lon=106),
    ],
    "mixed_valid_invalid_order": [node(3, "C"), None, node(1, "A"), {"id": 2}, node(2, "B", "hospital")],
    "duplicate_ids_kept": [node(1, "Kembar"), node(1, "Kembar")],
}
FILTER_TYPES = [None] + list(FacilityType)


def run_parse(case, facility_type=None):
    logs = _capture()
    try:
        try:
            result = {"ok": repr(OsmOverpassGateway()._parse_elements(PARSE_CASES[case], facility_type))}
        except Exception as exc:  # noqa: BLE001
            result = {"error": [type(exc).__name__, str(exc)]}
    finally:
        logs()
    return result


def run_parse_default_filter(case):
    return repr(OsmOverpassGateway()._parse_elements(PARSE_CASES[case]))


def _capture():
    handler = logging.Handler()
    records = []
    handler.emit = lambda r: records.append([r.name, r.levelname, r.getMessage()])
    lg = logging.getLogger("healty.osm_overpass")
    lg.addHandler(handler)
    lg.setLevel(logging.DEBUG)

    def stop():
        lg.removeHandler(handler)

    stop.records = records
    return stop


# ---- search_nearby end-to-end --------------------------------------------------------------------
class FakeClient:
    def __init__(self, log, behaviors, timeout):
        self.log, self.behaviors, self.timeout = log, behaviors, timeout

    async def __aenter__(self):
        self.log.append(["client.enter", self.timeout])
        return self

    async def __aexit__(self, *exc):
        self.log.append(["client.exit"])
        return False

    async def post(self, url, data=None, headers=None):
        self.log.append(["client.post", url, data, headers])
        return self._response()

    async def get(self, url, params=None):
        self.log.append(["client.get", url, params])
        return self._response()

    def _response(self):
        behavior = self.behaviors.pop(0)
        if isinstance(behavior, Exception):
            raise behavior
        return behavior


def resp(status=200, payload=None, json_exc=None):
    def _json():
        if json_exc:
            raise json_exc
        return payload
    return SimpleNamespace(status_code=status, json=_json)


SEARCH_CASES = {
    "ok_first_server": ((-6.2, 106.8, 5000, None), [resp(200, {"elements": SAMPLE_RESPONSE})]),
    "ok_filtered_hospital": ((-6.2, 106.8, 2500, FacilityType.HOSPITAL), [resp(200, {"elements": SAMPLE_RESPONSE})]),
    "ok_filtered_clinic": ((-6.2, 106.8, 2500, FacilityType.CLINIC), [resp(200, {"elements": SAMPLE_RESPONSE})]),
    "ok_filtered_puskesmas": ((-6.2, 106.8, 2500, FacilityType.PUSKESMAS), [resp(200, {"elements": SAMPLE_RESPONSE})]),
    "ok_filtered_pharmacy": ((-6.2, 106.8, 100, FacilityType.PHARMACY), [resp(200, {"elements": SAMPLE_RESPONSE})]),
    "int_coords_converted": ((-6, 107, 50000, None), [resp(200, {"elements": []})]),
    "no_elements_key": ((-6.2, 106.8, 5000, None), [resp(200, {}), resp(200, {})]),
    "second_after_500": ((-6.2, 106.8, 5000, None), [resp(500), resp(200, {"elements": [node(9)]})]),
    "second_after_exception": ((-6.2, 106.8, 5000, None), [httpx.ConnectError("boom"), resp(200, {"elements": [node(9)]})]),
    "second_rate_limited_after_bad_json": ((-6.2, 106.8, 5000, None),
                                          [resp(200, json_exc=ValueError("bad")), resp(429)]),
    "parse_error_falls_over": ((-6.2, 106.8, 5000, None),
                                [resp(200, ["not", "dict"]), resp(200, {"elements": [node(9)]})]),
    "all_fail": ((-6.2, 106.8, 5000, None), [resp(503), resp(404)]),
    "all_exceptions": ((-6.2, 106.8, 5000, None), [httpx.ReadTimeout("a"), httpx.ConnectError("b")]),
    "bad_lat_nan": ((float("nan"), 106.8, 5000, None), []),
    "bad_lat_bool": ((True, 106.8, 5000, None), []),
    "bad_lat_str": (("-6.2", 106.8, 5000, None), []),
    "bad_lon_range": ((-6.2, 181, 5000, None), []),
    "bad_lon_bool": ((-6.2, False, 5000, None), []),
    "bad_radius_99": ((-6.2, 106.8, 99, None), []),
    "bad_radius_float": ((-6.2, 106.8, 5000.0, None), []),
    "bad_radius_bool": ((-6.2, 106.8, True, None), []),
    "bad_radius_50001": ((-6.2, 106.8, 50001, None), []),
    "bad_type_str": ((-6.2, 106.8, 5000, "hospital"), []),
}


def run_search(case, timeout_seconds=None):
    args, behaviors = SEARCH_CASES[case]
    behaviors = list(behaviors)
    log = []

    def factory(timeout=None, headers=None):
        log.append(["AsyncClient", timeout, headers])
        return FakeClient(log, behaviors, timeout)

    logs = _capture()
    gateway = OsmOverpassGateway() if timeout_seconds is None else OsmOverpassGateway(timeout_seconds)
    try:
        with patch(PATCH, side_effect=factory), patch(SERVERS_PATCH, PINNED_SERVERS):
            try:
                result = {"ok": repr(asyncio.run(gateway.search_nearby(*args)))}
            except Exception as exc:  # noqa: BLE001
                result = {"error": [type(exc).__name__, str(exc)]}
    finally:
        logs()
    result["calls"] = log
    result["logs"] = logs.records
    return result


def run_filters():
    gateway = OsmOverpassGateway()
    return {str(t): gateway._facility_filters(t) for t in FILTER_TYPES}

import unittest

from app.application.dtos.radar_dtos import RadarQueryInput
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.domain.entities.facility import FacilityType, HealthcareFacility


def _fac(fid, name, source="OpenStreetMap (data komunitas; periksa ulang informasi penting)", **kw):
    return HealthcareFacility(
        id=fid, name=name, type=kw.pop("type", FacilityType.HOSPITAL), is_24_hours=None,
        has_emergency_room=kw.pop("er", None), phone_number=None, address="Jl. Contoh", city=None,
        latitude=-6.9 + kw.pop("dy", 0.0), longitude=107.6, verified_bpom=False, source=source,
    )


class _Repo:
    def __init__(self, rows): self.rows = rows
    async def find_facilities(self, *a): return self.rows


class _Osm:
    def __init__(self, rows): self.rows = rows
    async def search_nearby(self, *a): return self.rows


def _case(local, osm, **query):
    use_case = FindNearbyFacilitiesUseCase(_Repo(local), _Osm(osm))
    return use_case.execute(RadarQueryInput(latitude=-6.9, longitude=107.6, radius_km=10, **query))


class NameQueryTests(unittest.IsolatedAsyncioTestCase):
    async def test_name_query_filters_both_sources(self):
        official = "Terverifikasi Kemenkes; https://kemkes.go.id/x; diperiksa 2026-12-01"
        res = await _case([_fac("a", "RSUD Hasan Sadikin", official), _fac("b", "RS Lain", official)],
                          [_fac("c", "Klinik Hasan Medika"), _fac("d", "Apotek Z")], name_query="hasan")
        self.assertEqual(sorted(f.id for f in res.facilities), ["a", "c"])

    async def test_name_query_ignores_case_punctuation_and_extra_spaces(self):
        res = await _case([], [_fac("a", "R.S.  Mata Cicendo")], name_query="  rs MATA ")
        self.assertEqual([f.id for f in res.facilities], ["a"])

    async def test_blank_name_query_means_no_filter(self):
        res = await _case([], [_fac("a", "RS A"), _fac("b", "RS B", dy=0.01)], name_query="   ")
        self.assertEqual(len(res.facilities), 2)

    async def test_osm_only_results_are_listed(self):
        res = await _case([], [_fac("a", "RS Komunitas")])
        self.assertEqual(res.total_found, 1)

    async def test_nearest_emergency_never_comes_from_osm_only(self):
        res = await _case([], [_fac("a", "RS OSM", er=True)])
        self.assertIsNone(res.emergency_facility)

    async def test_too_long_name_query_rejected(self):
        with self.assertRaises(ValueError):
            await _case([], [], name_query="x" * 61)

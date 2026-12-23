import contextlib
import io
import re
import sys
import unittest
from unittest.mock import AsyncMock, MagicMock, patch
from datetime import datetime, timedelta, timezone
from pathlib import Path
from types import SimpleNamespace

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))
sys.path.insert(0, str(ROOT / "scripts"))

from app.application.dtos.radar_dtos import RadarQueryInput
from app.application.dtos.radar_dtos import GeocodeInput
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.use_cases.geocode_address import GeocodeAddressUseCase
from app.domain.entities.facility import FacilityType, HealthcareFacility
from app.infrastructure.database.supabase_facility_repository import SupabaseFacilityRepository
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway
from app.infrastructure.spatial.nominatim_geocoding_gateway import NominatimGeocodingGateway
import httpx
from seed_healthcare_facilities import (
    load_dataset,
    upload_facilities,
    validate_runtime_credentials,
    validate_seed_provenance,
)
from app.core.errors import ThirdPartyServiceError


def official_row(**overrides):
    row = {
        "id": "facility-1",
        "name": "RS Contoh",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": None,
        "address": "Jalan Contoh 1",
        "city": "Jakarta",
        "latitude": -6.2,
        "longitude": 106.8,
        "is_verified": True,
        "source_url": "https://data.kemkes.go.id/facilities/1",
        "verified_at": datetime.now(timezone.utc).isoformat(),
    }
    row.update(overrides)
    return row


class FacilityStatusProvenanceTests(unittest.IsolatedAsyncioTestCase):
    def test_facility_tel_link_only_accepts_plain_valid_phone_numbers(self):
        facility = HealthcareFacility(
            id="phone-test", name="Test", type=FacilityType.HOSPITAL,
            is_24_hours=None, has_emergency_room=None,
            phone_number="+62 (21) 555-0100", address="Test",
            latitude=-6.2, longitude=106.8,
        )
        self.assertEqual(facility.emergency_phone_url, "tel:+62215550100")
        for invalid in ("javascript:119", "119, tel:123", "021-555 ext 9", "12"):
            with self.subTest(phone=invalid):
                self.assertIsNone(
                    HealthcareFacility(
                        id="phone-test", name="Test", type=FacilityType.HOSPITAL,
                        is_24_hours=None, has_emergency_room=None,
                        phone_number=invalid, address="Test", latitude=-6.2, longitude=106.8,
                    ).emergency_phone_url
                )

    def test_radar_deduplicates_only_matching_names_near_each_other(self):
        def facility(identifier, name, latitude, longitude, facility_type=FacilityType.HOSPITAL):
            return HealthcareFacility(
                id=identifier, name=name, type=facility_type,
                is_24_hours=None, has_emergency_room=None, phone_number=None,
                address="Alamat", latitude=latitude, longitude=longitude,
                source="OpenStreetMap (data komunitas; periksa ulang informasi penting)",
            )

        official = facility("official", "RS Contoh", -6.2, 106.8)
        nearby_duplicate = facility("osm-duplicate", "RS. Contoh", -6.2002, 106.8001)
        nearby_distinct = facility("osm-clinic", "Klinik Berdampingan", -6.2002, 106.8001,
                                   FacilityType.CLINIC)
        distant_same_name = facility("osm-other-city", "RS Contoh", -6.21, 106.8)
        osm_area_duplicate = facility("osm-area-copy", "RS Contoh", -6.2001, 106.8)
        merged = FindNearbyFacilitiesUseCase._merge_and_deduplicate(
            FindNearbyFacilitiesUseCase.__new__(FindNearbyFacilitiesUseCase),
            [official], [nearby_duplicate, osm_area_duplicate, nearby_distinct, distant_same_name],
        )
        self.assertEqual(
            [item.id for item in merged],
            ["official", "osm-clinic", "osm-other-city"],
        )

    async def test_overpass_query_targets_nodes_ways_and_relations(self):
        response = SimpleNamespace(status_code=200, json=lambda: {"elements": []})
        client = AsyncMock()
        client.__aenter__.return_value = client
        client.get.return_value = response
        with patch("app.infrastructure.spatial.osm_overpass_gateway.httpx.AsyncClient", return_value=client):
            await OsmOverpassGateway().search_nearby(-6.2, 106.8, 5000)
        query = client.get.await_args.kwargs["params"]["data"]
        self.assertIn("nwr[", query)

    async def test_overpass_retries_incomplete_response_and_reads_healthcare_only_hospital(self):
        server_timeout = SimpleNamespace(
            status_code=200,
            json=lambda: {"remark": "runtime error: query timed out", "elements": []},
        )
        available = SimpleNamespace(status_code=200, json=lambda: {"elements": [{
            "id": 12, "type": "node", "lat": -6.91, "lon": 107.61,
            "tags": {"name": "Rumah Sakit Bandung", "healthcare": "hospital"},
        }]})
        client = AsyncMock()
        client.__aenter__.return_value = client
        client.get.return_value = server_timeout
        client.post.return_value = available
        with patch("app.infrastructure.spatial.osm_overpass_gateway.httpx.AsyncClient", return_value=client):
            facilities = await OsmOverpassGateway().search_nearby(
                -6.9175, 107.6191, 10_000, FacilityType.HOSPITAL,
            )
        self.assertEqual([item.name for item in facilities], ["Rumah Sakit Bandung"])
        client.get.assert_awaited_once()
        client.post.assert_awaited_once()
        query = client.post.await_args.kwargs["data"]["data"]
        self.assertIn('nwr["healthcare"="hospital"](-7.02000,107.52000,-6.82000,107.72000)', query)
        self.assertNotIn("-6.9175", query)

    async def test_radar_keeps_cached_facilities_if_wider_osm_search_fails(self):
        class EmptyDirectory:
            async def find_facilities(self, *args):
                return []

        available = SimpleNamespace(status_code=200, json=lambda: {"elements": [{
            "id": 12, "type": "node", "lat": -6.91, "lon": 107.61,
            "tags": {"name": "Rumah Sakit Bandung", "healthcare": "hospital"},
        }, {
            "id": 13, "type": "node", "lat": -6.91, "lon": 107.685,
            "tags": {"name": "Rumah Sakit Bandung Timur", "healthcare": "hospital"},
        }]})
        unavailable = SimpleNamespace(status_code=503)
        client = AsyncMock()
        client.__aenter__.return_value = client
        client.get.side_effect = [available, unavailable]
        client.post.return_value = unavailable
        use_case = FindNearbyFacilitiesUseCase(EmptyDirectory(), OsmOverpassGateway())

        two_mirrors = [("https://m1.test/api", "GET"), ("https://m2.test/api", "POST")]
        with patch("app.infrastructure.spatial.osm_overpass_gateway.httpx.AsyncClient", return_value=client), \
                patch("app.infrastructure.spatial.osm_overpass_gateway.OVERPASS_SERVERS", two_mirrors):
            for radius in (5, 10, 25):
                result = await use_case.execute(RadarQueryInput(
                    latitude=-6.9175, longitude=107.6191, radius_km=radius,
                ))
                self.assertEqual(result.radius_km, radius)
                expected = ["Rumah Sakit Bandung"]
                if radius >= 10:
                    expected.append("Rumah Sakit Bandung Timur")
                self.assertEqual([item.name for item in result.facilities], expected)
        self.assertEqual(client.get.await_count, 2)
        client.post.assert_awaited_once()
        self.assertTrue(any("radius ini belum lengkap" in warning for warning in result.data_warnings))

    async def test_nominatim_rejects_non_finite_coordinates(self):
        request = httpx.Request("GET", "https://nominatim.openstreetmap.org/search")
        response = httpx.Response(200, json=[{
            "lat": "NaN", "lon": "106.8", "display_name": "Lokasi Rusak",
        }], request=request)
        client = AsyncMock()
        client.__aenter__.return_value = client
        client.get.return_value = response
        with patch("app.infrastructure.spatial.nominatim_geocoding_gateway.httpx.AsyncClient", return_value=client):
            result = await NominatimGeocodingGateway().geocode("Lokasi tidak dikenal")
        self.assertIsNone(result)

    async def test_geocode_use_case_rejects_invalid_provider_coordinates(self):
        class InvalidGeocoder:
            async def geocode(self, query):
                return float("inf"), 106.8, "Jakarta"

        with self.assertRaises(ValueError):
            await GeocodeAddressUseCase(InvalidGeocoder()).execute(GeocodeInput("Jakarta"))

    async def test_overpass_rejects_invalid_coordinates_and_radius_before_network(self):
        gateway = OsmOverpassGateway()
        with patch("app.infrastructure.spatial.osm_overpass_gateway.httpx.AsyncClient") as client:
            for lat, lon, radius in [
                (float("nan"), 106.8, 5000),
                (-6.2, float("inf"), 5000),
                (-6.2, 106.8, -1),
                (-6.2, 106.8, 50001),
                (True, 106.8, 5000),
            ]:
                with self.subTest(lat=lat, lon=lon, radius=radius):
                    with self.assertRaises(ValueError):
                        await gateway.search_nearby(lat, lon, radius)
            client.assert_not_called()

    async def test_radar_returns_partial_osm_data_with_explicit_source_warning(self):
        osm_facility = HealthcareFacility(
            id="osm-1", name="Puskesmas Komunitas", type=FacilityType.PUSKESMAS,
            is_24_hours=None, has_emergency_room=None, phone_number=None,
            address="Jalan Komunitas", latitude=-6.2, longitude=106.8,
            source="OpenStreetMap (data komunitas; periksa ulang informasi penting)",
        )

        class UnavailableFacilityRepo:
            async def find_facilities(self, *args):
                raise ThirdPartyServiceError("Katalog resmi offline")

        class AvailableOSM:
            async def search_nearby(self, *args):
                return [osm_facility]

        result = await FindNearbyFacilitiesUseCase(
            UnavailableFacilityRepo(), AvailableOSM()
        ).execute(RadarQueryInput(latitude=-6.2, longitude=106.8))

        self.assertEqual([item.id for item in result.facilities], ["osm-1"])
        self.assertEqual(len(result.data_warnings), 1)
        self.assertIn("hanya mencakup OpenStreetMap", result.data_warnings[0])

    async def test_radar_warns_when_official_directory_returns_no_rows(self):
        osm_facility = HealthcareFacility(
            id="osm-empty-official", name="Klinik dari OSM", type=FacilityType.CLINIC,
            is_24_hours=None, has_emergency_room=None, phone_number=None,
            address="Jalan OSM", latitude=-6.2, longitude=106.8,
            source="OpenStreetMap (data komunitas; periksa ulang informasi penting)",
        )

        class EmptyOfficialDirectory:
            async def find_facilities(self, *args):
                return []

        class AvailableOSM:
            async def search_nearby(self, *args):
                return [osm_facility]

        result = await FindNearbyFacilitiesUseCase(
            EmptyOfficialDirectory(), AvailableOSM()
        ).execute(RadarQueryInput(latitude=-6.2, longitude=106.8))

        self.assertEqual([item.id for item in result.facilities], ["osm-empty-official"])
        self.assertTrue(any("tidak mengembalikan fasilitas terverifikasi" in warning
                            for warning in result.data_warnings))
        self.assertTrue(any("tidak membuktikan kelengkapan" in warning
                            for warning in result.data_warnings))

    async def test_radar_fails_when_every_facility_source_is_unavailable(self):
        class Unavailable:
            async def find_facilities(self, *args):
                raise ThirdPartyServiceError("Katalog resmi offline")
            async def search_nearby(self, *args):
                raise ThirdPartyServiceError("Overpass offline")

        with self.assertRaises(ThirdPartyServiceError):
            await FindNearbyFacilitiesUseCase(
                Unavailable(), Unavailable()
            ).execute(RadarQueryInput(latitude=-6.2, longitude=106.8))

    def test_status_migration_preserves_unknown_and_filters_unverified_rows(self):
        migration = (ROOT / "scripts/migration_facility_status_tristate.sql").read_text()
        self.assertIn("alter column is_24_hours drop default", migration)
        self.assertIn("alter column has_emergency_room drop default", migration)
        self.assertIn("set is_24_hours = null", migration)
        self.assertIn("has_emergency_room = null", migration)
        self.assertNotIn("where is_verified", migration.lower())
        self.assertIn("f.is_verified is true", migration)
        self.assertIn("f.verified_at between now() - interval '180 days' and now()", migration)
        self.assertIn("revoke all on function public.find_nearby_healthcare_facilities", migration)

    def test_facility_dataset_is_sirs_sourced_and_passes_provenance_gate(self):
        rows = load_dataset()
        self.assertGreater(len(rows), 3000)
        # Umur verified_at sengaja dinetralkan: kesegaran data dijaga gate seeder & RPC,
        # bukan oleh tes yang akan gagal sendiri setelah 180 hari.
        now = datetime.now(timezone.utc).isoformat()
        self.assertTrue(validate_seed_provenance([{**row, "verified_at": now} for row in rows]))
        self.assertTrue(all(
            re.fullmatch(r"https://sirs\.kemkes\.go\.id/fo/home/profile_rs/\d+", row["source_url"])
            for row in rows
        ))
        self.assertTrue(all(row["is_24_hours"] is None and row["has_emergency_room"] is None for row in rows))
        self.assertTrue(all(-11.5 <= row["latitude"] <= 6.5 and 94.5 <= row["longitude"] <= 141.5 for row in rows))

    def test_seed_rejects_duplicate_source_urls(self):
        row = {
            "name": "RS Contoh", "type": "hospital", "address": "Jalan Contoh",
            "latitude": -6.2, "longitude": 106.8, "is_verified": True,
            "source_url": "https://data.kemkes.go.id/facilities/1",
            "verified_at": datetime.now(timezone.utc).isoformat(),
        }
        self.assertFalse(validate_seed_provenance([row, {**row, "name": "RS Lain"}]))

    def test_seed_requires_recent_exact_verification_and_safe_official_source(self):
        row = {
            "name": "RS Contoh", "type": "hospital", "address": "Jalan Contoh",
            "latitude": -6.2, "longitude": 106.8, "is_verified": True,
            "source_url": "https://data.kemkes.go.id/facilities/1",
            "verified_at": datetime.now(timezone.utc).isoformat(),
        }
        self.assertTrue(validate_seed_provenance([row]))
        for overrides in (
            {"is_verified": "true"},
            {"source_url": "https://kemkes.go.id.evil.example/facility/1"},
            {"source_url": "https://user@data.kemkes.go.id/facility/1"},
            {"verified_at": (datetime.now(timezone.utc) - timedelta(days=181)).isoformat()},
            {"latitude": float("nan")},
            {"type": "unknown"},
        ):
            with self.subTest(overrides=overrides):
                self.assertFalse(validate_seed_provenance([{**row, **overrides}]))

    def test_facility_seeder_reports_partial_upload_failure_without_provider_details(self):
        good = MagicMock(status=201)
        good.__enter__.return_value = good
        good.__exit__.return_value = False
        from urllib.error import HTTPError
        provider_error = HTTPError("https://host", 503, "private provider details", {}, None)
        output = io.StringIO()
        with patch("seed_healthcare_facilities.urllib.request.urlopen", side_effect=[
            good, provider_error
        ]), contextlib.redirect_stdout(output):
            uploaded, failed = upload_facilities(
                [{"name": "A", "type": "hospital"}, {"name": "B", "type": "clinic"}],
                "https://project.supabase.co/rest/v1/healthcare_facilities", {}, batch_size=1,
            )
        self.assertEqual(uploaded, 1)
        self.assertTrue(failed)
        self.assertNotIn("private provider details", output.getvalue())
        provider_error.close()

    def test_facility_seed_requires_service_role_not_public_key(self):
        with self.assertRaises(ValueError):
            validate_runtime_credentials("https://project.supabase.co", "sb_publishable_public")
        validate_runtime_credentials("https://project.supabase.co", "sb_secret_server")

    def test_verified_unknown_status_stays_unknown_and_never_coerces_truthy_values(self):
        repo = SupabaseFacilityRepository(SimpleNamespace(is_configured=True))
        facility = repo._map_to_entity(official_row())
        self.assertIsNotNone(facility)
        self.assertIsNone(facility.is_24_hours)
        self.assertIsNone(facility.has_emergency_room)

        self.assertIsNone(repo._map_to_entity(official_row(is_24_hours="false")))
        self.assertIsNone(repo._map_to_entity(official_row(has_emergency_room=1)))

    async def test_invalid_official_directory_row_fails_provider_instead_of_becoming_empty(self):
        client = SimpleNamespace(
            is_configured=True,
            rpc=AsyncMock(return_value=[official_row(), official_row(is_verified=False)]),
        )
        repo = SupabaseFacilityRepository(client)
        with self.assertRaises(ThirdPartyServiceError):
            await repo.find_facilities(-6.2, 106.8)

    def test_official_source_must_be_a_specific_clean_https_resource(self):
        repo = SupabaseFacilityRepository(SimpleNamespace(is_configured=True))
        for url in (
            "https://kemkes.go.id",
            "https://user@data.kemkes.go.id/facilities/1",
            "https://data.kemkes.go.id:444/facilities/1",
            "https://data.kemkes.go.id:bad/facilities/1",
            "http://data.kemkes.go.id/facilities/1",
        ):
            with self.subTest(url=url):
                self.assertIsNone(repo._map_to_entity(official_row(source_url=url)))

    def test_osm_missing_tags_remain_unknown_and_community_emergency_is_not_verified(self):
        gateway = OsmOverpassGateway()
        parsed = gateway._parse_elements([{
            "type": "node",
            "id": 42,
            "lat": -6.2,
            "lon": 106.8,
            "tags": {"amenity": "hospital", "name": "RS Komunitas"},
        }])
        self.assertEqual(len(parsed), 1)
        self.assertIsNone(parsed[0].is_24_hours)
        self.assertIsNone(parsed[0].has_emergency_room)
        self.assertIsNone(gateway._parse_elements([{
            "type": "node", "id": 45, "lat": -6.2, "lon": 106.8,
            "tags": {"amenity": "hospital", "name": "RS Jam Operasional", "opening_hours": "Mo-Fr 08:00-17:00"},
        }])[0].is_24_hours)

        tagged = gateway._parse_elements([{
            "type": "node",
            "id": 43,
            "lat": -6.2,
            "lon": 106.8,
            "tags": {
                "amenity": "hospital", "name": "RS Tag OSM",
                "emergency": "yes", "opening_hours": "24/7",
            },
        }])
        self.assertIs(tagged[0].has_emergency_room, True)
        self.assertTrue(tagged[0].source.startswith("OpenStreetMap"))
        self.assertEqual(
            gateway._parse_elements([{
                "type": "node", "id": 44, "lat": -6.2, "lon": 106.8,
                "tags": {"amenity": "hospital", "name": "RS Filter"},
            }], FacilityType.PHARMACY),
            [],
        )
        self.assertEqual(gateway._parse_elements([None, {"tags": []}]), [])
        self.assertEqual(
            gateway._parse_elements([
                {"type": "node", "id": 47, "lat": -6.2, "lon": 106.8,
                 "tags": {"name": "Kategori Tidak Dikenal", "amenity": "social_facility"}},
                {"type": "node", "id": 48, "lat": -6.2, "lon": 106.8,
                 "tags": {"name": "Kategori Kosong"}},
            ]),
            [],
        )
        puskesmas = gateway._parse_elements([{
            "type": "node", "id": 49, "lat": -6.2, "lon": 106.8,
            "tags": {"name": "Puskesmas Contoh", "amenity": "clinic"},
        }])
        self.assertEqual(puskesmas[0].type, FacilityType.PUSKESMAS)
        malformed_optional_tags = gateway._parse_elements([{
            "type": "node", "id": 46, "lat": -6.2, "lon": 106.8,
            "tags": {
                "amenity": "hospital", "name": "RS Data Tidak Lengkap",
                "phone": ["kontak palsu"], "addr:street": {"unexpected": "object"},
                "addr:city": 123,
            },
        }])
        self.assertEqual(len(malformed_optional_tags), 1)
        self.assertIsNone(malformed_optional_tags[0].phone_number)
        self.assertIsNone(malformed_optional_tags[0].city)
        self.assertEqual(
            gateway._parse_elements([{
                "type": "node", "lat": -6.2, "lon": 106.8,
                "tags": {"amenity": "hospital", "name": "Tanpa ID OSM"},
            }]),
            [],
        )

    async def test_only_emergency_filter_excludes_unverified_osm_tag(self):
        local_facility = HealthcareFacility(
            id="verified-1", name="RS Terverifikasi", type=FacilityType.HOSPITAL,
            is_24_hours=True, has_emergency_room=True, phone_number=None,
            address="Jalan Resmi", latitude=-6.2, longitude=106.8,
            source="Terverifikasi Kemenkes; https://data.kemkes.go.id/facilities/1; diperiksa hari ini",
        )
        community_facility = HealthcareFacility(
            id="osm-2", name="RS Tag OSM", type=FacilityType.HOSPITAL,
            is_24_hours=True, has_emergency_room=True, phone_number=None,
            address="Jalan Komunitas", latitude=-6.201, longitude=106.801,
            source="OpenStreetMap (data komunitas; periksa ulang informasi penting)",
        )

        class FacilityRepo:
            async def find_facilities(self, *args):
                return [local_facility]

        class OSMGateway:
            async def search_nearby(self, *args):
                return [community_facility]

        use_case = FindNearbyFacilitiesUseCase(FacilityRepo(), OSMGateway())
        result = await use_case.execute(RadarQueryInput(
            latitude=-6.2, longitude=106.8, radius_km=2, only_emergency=True,
        ))

        self.assertEqual([facility.id for facility in result.facilities], ["verified-1"])
        self.assertEqual(result.emergency_facility.id, "verified-1")


if __name__ == "__main__":
    unittest.main()

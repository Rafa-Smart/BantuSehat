"""Characterization of store (HTTP) error handling in community services.

The fake client raises httpx errors the way SupabaseClient does. `make_store`
is the only wiring seam: it adapts the fake client for the services.
"""

import unittest
from uuid import uuid4

import httpx

from app.infrastructure.database.supabase_community_store import SupabaseCommunityStore
from app.application.services.community_dm_service import CommunityDmService
from app.application.services.community_service import CommunityError, CommunityService
from app.presentation.api.v1.routers.community.shared import translate


def make_store(client):
    return SupabaseCommunityStore(client)


def http_error(status: int, body: bytes = b"{}") -> httpx.HTTPStatusError:
    request = httpx.Request("POST", "https://example.supabase.co/rest/v1/rpc/x")
    response = httpx.Response(status, content=body, request=request)
    return httpx.HTTPStatusError(str(status), request=request, response=response)


class FakeClient:
    is_configured = True
    base_url = "https://example.supabase.co"

    def __init__(self, tables=None, rpc_results=None):
        self.tables = tables or {}
        self.rpc_results = rpc_results or {}
        self.calls = []

    async def get(self, table, params=None):
        self.calls.append(("get", table))
        result = self.tables.get(table, [])
        if isinstance(result, Exception):
            raise result
        return result

    async def rpc(self, name, payload):
        self.calls.append(("rpc", name))
        result = self.rpc_results.get(name)
        if isinstance(result, Exception):
            raise result
        return result


DOCTOR = str(uuid4())
PATIENT = str(uuid4())
SLOT_ID = uuid4()


def booking_client(rpc_error=None, **extra_rpc):
    rpc = {"consume_community_action_limit": 0, "book_community_consultation": rpc_error,
           "close_community_doctor_slot": rpc_error}
    rpc.update(extra_rpc)
    return FakeClient(
        tables={
            "community_members": [{"user_id": DOCTOR, "role": "doctor", "display_name": "Dr"}],
            "doctor_slots": [{"id": str(SLOT_ID), "doctor_id": DOCTOR, "is_open": True,
                              "starts_at": "2999-01-01T00:00:00Z"}],
        },
        rpc_results=rpc,
    )


class CommunityStoreErrorTests(unittest.IsolatedAsyncioTestCase):
    async def _book_error(self, status):
        client = booking_client(http_error(status))
        # PATIENT has no member row: member() would upsert, so give a row.
        client.tables["community_members"].append({"user_id": PATIENT, "role": "patient"})
        service = CommunityService(make_store(client))
        with self.assertRaises(CommunityError) as ctx:
            await service.book(PATIENT, SLOT_ID, "note")
        return ctx.exception

    async def test_book_conflict_409_maps_to_already_booked(self):
        exc = await self._book_error(409)
        self.assertEqual((exc.status_code, str(exc)), (409, "Jadwal baru saja dipesan. Pilih waktu lain."))

    async def test_book_400_maps_to_quota(self):
        exc = await self._book_error(400)
        self.assertEqual((exc.status_code, str(exc)),
                         (409, "Jadwal atau kuota bulan ini sudah tidak tersedia."))

    async def test_book_other_status_propagates_as_translated_503(self):
        client = booking_client(http_error(500))
        client.tables["community_members"].append({"user_id": PATIENT, "role": "patient"})
        service = CommunityService(make_store(client))
        with self.assertRaises(Exception) as ctx:
            await service.book(PATIENT, SLOT_ID, "note")
        self.assertEqual(translate(ctx.exception).status_code, 503)

    async def test_close_slot_400_maps_to_booked(self):
        service = CommunityService(make_store(booking_client(http_error(400))))
        with self.assertRaises(CommunityError) as ctx:
            await service.close_slot(DOCTOR, SLOT_ID)
        self.assertEqual((ctx.exception.status_code, str(ctx.exception)),
                         (409, "Jadwal sudah dipesan. Proses janji terlebih dahulu."))

    async def _dm_decide(self, error):
        other = str(uuid4())
        thread_id = uuid4()
        client = FakeClient(
            tables={"community_dm_threads": [{
                "id": str(thread_id), "member_low": PATIENT, "member_high": other, "requested_by": other,
            }]},
            rpc_results={"community_dm_decide": error},
        )
        service = CommunityDmService(make_store(client))
        with self.assertRaises(Exception) as ctx:
            await service.decide(PATIENT, thread_id, True)
        return ctx.exception

    async def test_dm_rpc_p0001_and_22023_map_to_403(self):
        for code in ("P0001", "22023"):
            exc = await self._dm_decide(http_error(400, f'{{"code": "{code}"}}'.encode()))
            self.assertIsInstance(exc, CommunityError)
            self.assertEqual((exc.status_code, str(exc)),
                             (403, "Percakapan tidak tersedia untuk tindakan ini."))

    async def test_dm_rpc_non_json_error_reraises(self):
        for body, status, text in (
            (b"<html>oops</html>", 500, "Penyimpanan komunitas belum siap. Periksa migrasi Supabase."),
            (b"not json", 409, "Data sudah berubah. Muat ulang lalu coba lagi."),
            (b'{"code": "XX000"}', 500, "Penyimpanan komunitas belum siap. Periksa migrasi Supabase."),
            (b'[1, 2]', 500, "Penyimpanan komunitas belum siap. Periksa migrasi Supabase."),
        ):
            exc = await self._dm_decide(http_error(status, body))
            self.assertNotIsInstance(exc, CommunityError)
            mapped = translate(exc)
            self.assertEqual((mapped.status_code, mapped.detail), (status if status == 409 else 503, text))

    def _posts_client(self, rpc_error):
        return FakeClient(
            tables={"community_posts": [], "community_members": []},
            rpc_results={"community_feed": rpc_error},
        )

    async def test_list_posts_rpc_400_or_404_falls_back_to_table_query(self):
        for status in (400, 404):
            client = self._posts_client(http_error(status))
            posts = await CommunityService(make_store(client)).list_posts()
            self.assertEqual(posts, [])
            self.assertIn(("get", "community_posts"), client.calls)

    async def test_list_posts_generic_error_falls_back_to_table_query(self):
        client = self._posts_client(RuntimeError("boom"))
        posts = await CommunityService(make_store(client)).list_posts()
        self.assertEqual(posts, [])
        self.assertIn(("get", "community_posts"), client.calls)

    async def test_list_posts_rpc_500_propagates(self):
        client = self._posts_client(http_error(500))
        with self.assertRaises(Exception) as ctx:
            await CommunityService(make_store(client)).list_posts()
        self.assertEqual(translate(ctx.exception).status_code, 503)
        self.assertNotIn(("get", "community_posts"), client.calls)

    async def test_translate_409_and_other_store_errors(self):
        for exc, status, detail in (
            (http_error(409), 409, "Data sudah berubah. Muat ulang lalu coba lagi."),
            (http_error(500), 503, "Penyimpanan komunitas belum siap. Periksa migrasi Supabase."),
        ):
            client = FakeClient(tables={"community_members": exc})
            with self.assertRaises(Exception) as ctx:
                await CommunityService(make_store(client)).member(PATIENT)
            mapped = translate(ctx.exception)
            self.assertEqual((mapped.status_code, mapped.detail), (status, detail))
        mapped = translate(RuntimeError("x"))
        self.assertEqual((mapped.status_code, mapped.detail), (503, "Layanan komunitas sementara tidak tersedia."))
        mapped = translate(httpx.ConnectError("down"))
        self.assertEqual((mapped.status_code, mapped.detail), (503, "Layanan komunitas sementara tidak tersedia."))


    async def test_video_join_store_errors_map_through_translate(self):
        from app.application.services.consultation_video_service import ConsultationVideoService
        for exc, status, detail in (
            (http_error(409), 409, "Data sudah berubah. Muat ulang lalu coba lagi."),
            (http_error(500), 503, "Penyimpanan komunitas belum siap. Periksa migrasi Supabase."),
        ):
            client = FakeClient(tables={"consultation_appointments": exc})
            video = ConsultationVideoService(CommunityService(make_store(client)), daily=None)
            with self.assertRaises(Exception) as ctx:
                await video.join_credentials(PATIENT, uuid4())
            mapped = translate(ctx.exception)
            self.assertEqual((mapped.status_code, mapped.detail), (status, detail))

    def test_container_and_router_wiring_use_community_store(self):
        from app.composition import container
        from app.presentation.api.v1.routers.community import shared
        for obj in (container.get_consultation_video_service().community,
                    shared.service(), shared.dm_service().community):
            self.assertIsInstance(obj.db, SupabaseCommunityStore)
        self.assertIsInstance(shared.dm_service().db, SupabaseCommunityStore)


if __name__ == "__main__":
    unittest.main()

from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock, call

from app.application.ports.video_gateway import VideoUnavailable
from app.infrastructure.video.daily_client import DailyClient


class DailyClientTests(IsolatedAsyncioTestCase):
    async def test_closing_a_room_ejects_both_roles_before_deletion(self):
        client = DailyClient("synthetic-key")
        client._request = AsyncMock(return_value={})
        await client.close_room("bs-test", ["patient", "doctor"])
        self.assertEqual(client._request.await_args_list, [
            call("POST", "/rooms/bs-test/eject", {"user_ids": ["patient", "doctor"], "ban": True}),
            call("DELETE", "/rooms/bs-test"),
        ])

    async def test_create_response_reads_daily_config_field(self):
        client = DailyClient("synthetic-key")
        client._request = AsyncMock(return_value={
            "name": "bs-test", "privacy": "private", "url": "https://example.daily.co/bs-test",
            "config": {"max_participants": 2, "exp": 1800001200},
        })
        url = await client.ensure_room("bs-test", 1800000000, 1800001200)
        self.assertEqual(url, "https://example.daily.co/bs-test")

    async def test_mismatched_room_config_is_rejected(self):
        client = DailyClient("synthetic-key")
        client._request = AsyncMock(return_value={
            "name": "bs-test", "privacy": "public", "url": "https://example.daily.co/bs-test",
            "config": {"max_participants": 2, "exp": 1800001200},
        })
        with self.assertRaises(VideoUnavailable):
            await client.ensure_room("bs-test", 1800000000, 1800001200)

    async def test_bad_request_without_already_exists_does_not_lookup(self):
        import httpx
        client = DailyClient("synthetic-key")
        req = httpx.Request("POST", "https://api.daily.co/v1/rooms")
        resp = httpx.Response(400, text='{"error":"invalid-request-error"}', request=req)
        client._request = AsyncMock(side_effect=httpx.HTTPStatusError("400", request=req, response=resp))
        with self.assertRaises(VideoUnavailable):
            await client.ensure_room("bs-test", 1800000000, 1800001200)
        self.assertEqual(client._request.await_count, 1)

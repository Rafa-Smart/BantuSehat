from unittest import IsolatedAsyncioTestCase
from unittest.mock import AsyncMock

from app.application.ports.video_gateway import VideoUnavailable
from app.infrastructure.video.daily_client import DailyClient


class DailyClientTests(IsolatedAsyncioTestCase):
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

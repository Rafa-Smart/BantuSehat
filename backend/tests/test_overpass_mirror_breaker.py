import unittest
from unittest.mock import AsyncMock, MagicMock, patch

import httpx

from app.core.errors import ThirdPartyServiceError
from app.infrastructure.spatial import osm_overpass_gateway as module
from app.infrastructure.spatial.osm_overpass_gateway import OsmOverpassGateway
from app.infrastructure.spatial.overpass_mirror_breaker import OverpassMirrorBreaker

MIRRORS = [("https://a", "GET"), ("https://b", "POST"), ("https://c", "POST")]
XML_ERROR = "<?xml version='1.0'?><html>Error: runtime error: open64</html>"
GOOD = {"elements": [{"type": "node", "id": 1, "lat": -6.9, "lon": 107.6,
                      "tags": {"name": "RS Contoh", "amenity": "hospital"}}]}


class BreakerTests(unittest.TestCase):
    def test_failed_mirror_is_skipped_during_cooldown(self):
        now = [0.0]
        breaker = OverpassMirrorBreaker(clock=lambda: now[0], cooldown=60)
        breaker.record_failure("https://a")
        self.assertEqual([m[0] for m in breaker.usable(MIRRORS)], ["https://b", "https://c"])
        now[0] = 61
        self.assertEqual(len(breaker.usable(MIRRORS)), 3)

    def test_all_cooling_returns_all(self):
        breaker = OverpassMirrorBreaker(clock=lambda: 0.0, cooldown=60)
        for url, _ in MIRRORS:
            breaker.record_failure(url)
        self.assertEqual(len(breaker.usable(MIRRORS)), 3)


def _client(responses):
    """httpx.AsyncClient palsu: respons berurutan per pemanggilan get/post."""
    queue = list(responses)

    async def call(*_a, **_k):
        item = queue.pop(0)
        if isinstance(item, Exception):
            raise item
        return item

    client = MagicMock()
    client.__aenter__ = AsyncMock(return_value=client)
    client.__aexit__ = AsyncMock(return_value=False)
    client.get = AsyncMock(side_effect=call)
    client.post = AsyncMock(side_effect=call)
    return client


def _resp(status, *, json=None, text=None):
    request = httpx.Request("GET", "https://x")
    if json is not None:
        return httpx.Response(status, json=json, request=request)
    return httpx.Response(status, text=text or "", request=request)


class GatewayMirrorTests(unittest.IsolatedAsyncioTestCase):
    async def _search(self, responses):
        client = _client(responses)
        with patch.object(module, "OVERPASS_SERVERS", MIRRORS), \
                patch.object(module.httpx, "AsyncClient", return_value=client):
            return await OsmOverpassGateway().search_nearby(-6.9, 107.6, 5000)

    async def test_http_200_with_xml_error_falls_through_to_next_mirror(self):
        found = await self._search([_resp(200, text=XML_ERROR), _resp(200, json=GOOD)])
        self.assertEqual([f.name for f in found], ["RS Contoh"])

    async def test_504_then_unexpected_exception_then_success(self):
        found = await self._search([_resp(504), RuntimeError("boom"), _resp(200, json=GOOD)])
        self.assertEqual(len(found), 1)

    async def test_all_mirrors_fail_raises_third_party_error(self):
        with self.assertRaises(ThirdPartyServiceError):
            await self._search([_resp(504), _resp(200, text=XML_ERROR), _resp(502)])

    async def test_failed_mirror_not_retried_on_next_search(self):
        gateway = OsmOverpassGateway()
        client = _client([_resp(504), _resp(200, json=GOOD), _resp(200, json=GOOD)])
        with patch.object(module, "OVERPASS_SERVERS", MIRRORS), \
                patch.object(module.httpx, "AsyncClient", return_value=client):
            await gateway.search_nearby(-6.9, 107.6, 5000)
            await gateway.search_nearby(-6.9, 107.6, 5000, module.FacilityType.CLINIC)
        self.assertEqual(client.get.await_count, 1)  # mirror "a" (GET) hanya dicoba sekali

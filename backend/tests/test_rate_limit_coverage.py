"""Batas permintaan: logika jendela geser, IP klien di belakang proxy, dan cakupan rute."""

import unittest

from fastapi.routing import APIRoute
from starlette.requests import Request

from app.application.services.sliding_window_limiter import SlidingWindowLimiter
from app.presentation.ip_rate_limiting import client_ip


def _request(headers: dict[str, str] | None = None, client: tuple[str, int] | None = ("10.0.0.9", 1234)):
    raw_headers = [(k.lower().encode(), v.encode()) for k, v in (headers or {}).items()]
    scope = {"type": "http", "headers": raw_headers, "client": client}
    return Request(scope)


class SlidingWindowLimiterTests(unittest.TestCase):
    def test_allows_up_to_limit_then_reports_retry_after(self):
        limiter = SlidingWindowLimiter()
        self.assertEqual(limiter.hit("k", 3, 60, now=100.0), 0.0)
        self.assertEqual(limiter.hit("k", 3, 60, now=110.0), 0.0)
        self.assertEqual(limiter.hit("k", 3, 60, now=120.0), 0.0)
        retry = limiter.hit("k", 3, 60, now=130.0)
        self.assertAlmostEqual(retry, 30.0)

    def test_window_slides_and_frees_capacity(self):
        limiter = SlidingWindowLimiter()
        for t in (0.0, 1.0):
            limiter.hit("k", 2, 60, now=t)
        self.assertGreater(limiter.hit("k", 2, 60, now=2.0), 0)
        self.assertEqual(limiter.hit("k", 2, 60, now=61.0), 0.0)

    def test_keys_are_independent(self):
        limiter = SlidingWindowLimiter()
        self.assertEqual(limiter.hit("a", 1, 60, now=0.0), 0.0)
        self.assertGreater(limiter.hit("a", 1, 60, now=1.0), 0)
        self.assertEqual(limiter.hit("b", 1, 60, now=1.0), 0.0)

    def test_memory_is_bounded_by_max_keys(self):
        limiter = SlidingWindowLimiter(max_keys=100)
        for i in range(1000):
            limiter.hit(f"ip-{i}", 5, 60, now=float(i))
        self.assertLessEqual(len(limiter._hits), 100)

    def test_rejects_invalid_policy(self):
        limiter = SlidingWindowLimiter()
        with self.assertRaises(ValueError):
            limiter.hit("k", 0, 60)
        with self.assertRaises(ValueError):
            limiter.hit("k", 1, 0)


class ClientIpTests(unittest.TestCase):
    def test_uses_rightmost_forwarded_hop_not_spoofable_leftmost(self):
        request = _request({"x-forwarded-for": "6.6.6.6, 203.0.113.7"})
        self.assertEqual(client_ip(request), "203.0.113.7")

    def test_falls_back_to_socket_address(self):
        self.assertEqual(client_ip(_request()), "10.0.0.9")


class RouteCoverageTests(unittest.TestCase):
    """Endpoint tulis pasien dan endpoint anonim yang sensitif wajib punya pembatas."""

    REQUIRED = {
        ("POST", "/measurements"),
        ("POST", "/screening/{module_id}/next"),
        ("POST", "/screening/{module_id}/evaluate"),
        ("POST", "/screening/history"),
        ("PUT", "/profile/medical"),
        ("POST", "/privacy/consent"),
        ("POST", "/privacy/consent/withdraw"),
        ("POST", "/handshake/claim"),
        ("POST", "/handshake/complete"),
        ("GET", "/handshake/status/{session_id}"),
        ("GET", "/lab/dictionary"),
        ("GET", "/triage/guidelines/sources"),
        ("GET", "/screening/modules"),
    }

    @classmethod
    def setUpClass(cls):
        import app.main as main_module

        cls.routers = {
            name: value for name, value in vars(main_module).items()
            if name.endswith("_router") and hasattr(value, "routes")
        }

    def _limited_routes(self):
        def dependency_names(dependant, acc):
            for dep in dependant.dependencies:
                acc.add(getattr(dep.call, "__name__", ""))
                dependency_names(dep, acc)
            return acc

        found = {}
        for router in self.routers.values():
            for route in router.routes:
                if not isinstance(route, APIRoute):
                    continue
                names = dependency_names(route.dependant, set())
                limited = any(n.startswith(("rate_limit_", "ip_rate_limit_")) for n in names)
                for method in route.methods:
                    found[(method, route.path)] = limited
        return found

    def test_sensitive_routes_have_a_rate_limit(self):
        limited = self._limited_routes()
        missing = sorted(key for key in self.REQUIRED if not limited.get(key, False))
        self.assertEqual(missing, [], f"Rute tanpa pembatas: {missing}")

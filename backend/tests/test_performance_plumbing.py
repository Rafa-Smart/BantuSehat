"""Klien HTTP bersama, verifikasi JWT lokal (JWKS ES256), Server-Timing, dan GZip."""
import asyncio
import base64
import json
import time
from contextlib import asynccontextmanager
from unittest.mock import patch
from uuid import uuid4

import httpx
import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import decode_dss_signature
from fastapi import FastAPI
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient

from app.core.auth_errors import InvalidAccessToken
from app.core.request_timing import reset_request_timing, start_request_timing
from app.infrastructure.auth import supabase_jwks_token_verifier as jwks_module
from app.infrastructure.auth.supabase_jwks_token_verifier import SupabaseJwksTokenVerifier
from app.infrastructure.http import pooled_client as pool
from app.presentation.server_timing import ServerTimingMiddleware

USER = str(uuid4())


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode()


def _jwk(private: ec.EllipticCurvePrivateKey, kid: str) -> dict:
    numbers = private.public_key().public_numbers()
    return {"kty": "EC", "crv": "P-256", "kid": kid, "use": "sig", "alg": "ES256",
            "x": _b64(numbers.x.to_bytes(32, "big")), "y": _b64(numbers.y.to_bytes(32, "big"))}


def _token(private, kid="k1", alg="ES256", **claims) -> str:
    body = {"sub": USER, "aud": "authenticated", "exp": int(time.time()) + 3600, **claims}
    signing_input = f"{_b64(json.dumps({'alg': alg, 'kid': kid}).encode())}.{_b64(json.dumps(body).encode())}"
    r, s = decode_dss_signature(private.sign(signing_input.encode(), ec.ECDSA(hashes.SHA256())))
    return f"{signing_input}.{_b64(r.to_bytes(32, 'big') + s.to_bytes(32, 'big'))}"


class FakeRemote:
    def __init__(self):
        self.verify_calls = 0
        self.recent_calls = 0

    async def verify(self, token):
        self.verify_calls += 1
        return "remote-user"

    async def verify_recent_authentication(self, token, max_age_seconds=300):
        self.recent_calls += 1
        return "remote-recent"


class JwksServer:
    def __init__(self, keys=None, fail=False):
        self.keys, self.fail, self.fetches = keys or [], fail, 0

    def factory(self):
        server = self

        class Session:
            async def get(self, url, **_):
                server.fetches += 1
                assert url.endswith("/auth/v1/.well-known/jwks.json")
                if server.fail:
                    raise httpx.ConnectError("down")
                return httpx.Response(200, json={"keys": server.keys}, request=httpx.Request("GET", url))

        @asynccontextmanager
        async def fake(timeout, label="db"):
            yield Session()
        return fake


def _verifier(server, remote=None, clock=time.time):
    return SupabaseJwksTokenVerifier("https://p.supabase.co", "pub", remote=remote or FakeRemote(), clock=clock)


def _run(coro_fn, server):
    with patch.object(jwks_module, "pooled_client", server.factory()):
        return asyncio.run(coro_fn())


# ─── JWKS ────────────────────────────────────────────────────────────────────

def test_valid_es256_token_is_verified_locally_and_keys_are_cached():
    key = ec.generate_private_key(ec.SECP256R1())
    server, remote = JwksServer([_jwk(key, "k1")]), FakeRemote()
    verifier = _verifier(server, remote)

    async def go():
        return [await verifier.verify(_token(key)) for _ in range(3)]
    assert _run(go, server) == [USER] * 3
    assert server.fetches == 1 and remote.verify_calls == 0


@pytest.mark.parametrize("claims", [
    {"exp": int(time.time()) - 60}, {"aud": "anon"}, {"sub": "bukan-uuid"}, {"exp": "besok"},
])
def test_invalid_claims_are_rejected(claims):
    key = ec.generate_private_key(ec.SECP256R1())
    server = JwksServer([_jwk(key, "k1")])
    verifier = _verifier(server)
    with pytest.raises(InvalidAccessToken):
        _run(lambda: verifier.verify(_token(key, **claims)), server)


def test_token_signed_by_another_key_is_rejected_without_remote_fallback():
    trusted, attacker = ec.generate_private_key(ec.SECP256R1()), ec.generate_private_key(ec.SECP256R1())
    server, remote = JwksServer([_jwk(trusted, "k1")]), FakeRemote()
    with pytest.raises(InvalidAccessToken):
        _run(lambda: _verifier(server, remote).verify(_token(attacker)), server)
    assert remote.verify_calls == 0


@pytest.mark.parametrize("token", ["", "a.b", "x.y.z", "a.b.c.d"])
def test_malformed_tokens_are_rejected(token):
    server = JwksServer()
    with pytest.raises(InvalidAccessToken):
        _run(lambda: _verifier(server).verify(token), server)


def test_hs256_token_uses_remote_verification():
    key = ec.generate_private_key(ec.SECP256R1())
    server, remote = JwksServer([_jwk(key, "k1")]), FakeRemote()
    assert _run(lambda: _verifier(server, remote).verify(_token(key, alg="HS256")), server) == "remote-user"
    assert remote.verify_calls == 1 and server.fetches == 0


def test_unknown_kid_refreshes_once_then_falls_back_to_remote():
    key = ec.generate_private_key(ec.SECP256R1())
    server, remote = JwksServer([_jwk(key, "k1")]), FakeRemote()
    verifier = _verifier(server, remote)

    async def go():
        await verifier.verify(_token(key))
        return await verifier.verify(_token(key, kid="rotated"))
    assert _run(go, server) == "remote-user"
    assert server.fetches == 1  # refresh dibatasi MIN_REFRESH_INTERVAL_SECONDS


def test_rotated_key_is_picked_up_after_refresh_interval():
    old, new = ec.generate_private_key(ec.SECP256R1()), ec.generate_private_key(ec.SECP256R1())
    server, remote = JwksServer([_jwk(old, "k1")]), FakeRemote()
    now = [1000.0]
    verifier = _verifier(server, remote, clock=lambda: now[0])

    async def go():
        await verifier.verify(_token(old, exp=5000))
        server.keys = [_jwk(new, "k2")]
        now[0] += jwks_module.MIN_REFRESH_INTERVAL_SECONDS + 1
        return await verifier.verify(_token(new, kid="k2", exp=5000))
    assert _run(go, server) == USER
    assert server.fetches == 2 and remote.verify_calls == 0


def test_jwks_outage_falls_back_to_remote():
    key = ec.generate_private_key(ec.SECP256R1())
    server, remote = JwksServer(fail=True), FakeRemote()
    assert _run(lambda: _verifier(server, remote).verify(_token(key)), server) == "remote-user"


def test_recent_authentication_is_always_checked_remotely():
    server, remote = JwksServer(), FakeRemote()
    assert _run(lambda: _verifier(server, remote).verify_recent_authentication("t"), server) == "remote-recent"
    assert remote.recent_calls == 1


def test_composition_returns_one_shared_verifier():
    from app.composition.core import get_token_verifier

    async def go():
        return await get_token_verifier(), await get_token_verifier()
    first, second = asyncio.run(go())
    assert first is second and isinstance(first, SupabaseJwksTokenVerifier)


# ─── klien HTTP bersama ──────────────────────────────────────────────────────

def test_pooled_client_reuses_one_connection_pool_and_applies_timeout_per_call():
    seen = []

    def handler(request):
        seen.append(request.extensions["timeout"]["read"])
        return httpx.Response(200, json={})

    async def go():
        real = httpx.AsyncClient(transport=httpx.MockTransport(handler))
        with patch.object(pool.httpx, "AsyncClient", lambda **_: real):
            async with pool.pooled_client(timeout=5.0) as a:
                await a.get("https://x/1")
            async with pool.pooled_client(timeout=15.0) as b:
                await b.post("https://x/2", json={})
            same = pool.shared_async_client() is real
            await pool.close_shared_clients()
            return same, real.is_closed
    same, closed = asyncio.run(go())
    assert same and closed and seen == [5.0, 15.0]


def test_pooled_client_records_server_timing_label():
    async def go():
        real = httpx.AsyncClient(transport=httpx.MockTransport(lambda r: httpx.Response(204)))
        timings, token = start_request_timing()
        try:
            with patch.object(pool.httpx, "AsyncClient", lambda **_: real):
                async with pool.pooled_client(timeout=1.0) as session:
                    await session.get("https://x/a")
                    await session.delete("https://x/b")
                await pool.close_shared_clients()
        finally:
            reset_request_timing(token)
        return timings.header_value()
    header = asyncio.run(go())
    assert header.startswith('db;desc="n=2";dur=') and "app;dur=" in header and "https" not in header


# ─── Server-Timing + GZip ────────────────────────────────────────────────────

def _app():
    app = FastAPI()

    @app.get("/big")
    async def big():
        return {"rows": ["isi-medis-panjang"] * 400}

    @app.get("/stream")
    async def stream():
        async def events():
            yield b"data: satu\n\n"
            yield b"data: dua\n\n"
        return StreamingResponse(events(), media_type="text/event-stream")

    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(ServerTimingMiddleware)
    return app


def test_server_timing_header_and_gzip_on_large_json():
    response = TestClient(_app()).get("/big", headers={"accept-encoding": "gzip"})
    assert response.headers["content-encoding"] == "gzip"
    assert response.headers["server-timing"].startswith("app;dur=")
    assert "isi-medis" not in response.headers["server-timing"]


def test_event_stream_is_not_compressed():
    response = TestClient(_app()).get("/stream", headers={"accept-encoding": "gzip"})
    assert "content-encoding" not in response.headers
    assert response.text == "data: satu\n\ndata: dua\n\n"


def test_main_app_has_server_timing_and_gzip():
    from app.main import app
    names = [m.cls.__name__ for m in app.user_middleware]
    assert names[0] == "ServerTimingMiddleware" and "GZipMiddleware" in names

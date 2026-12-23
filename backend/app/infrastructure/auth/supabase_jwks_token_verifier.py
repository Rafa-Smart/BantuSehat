"""Verifikasi access token Supabase secara lokal dengan JWKS (ES256), tanpa jaringan per request.

Sebelumnya setiap request memanggil `GET /auth/v1/user` (satu perjalanan lintas benua).
Token ES256 kini diverifikasi dengan kunci publik proyek yang di-cache:
- tanda tangan, `exp`, `aud=authenticated`, dan `sub` (UUID) wajib valid;
- token HS256 (proyek lama / Supabase lokal), JWKS tak tersedia, atau `kid` tak dikenal
  setelah refresh -> jatuh ke verifikasi jarak jauh (perilaku lama);
- `verify_recent_authentication` (mis. hapus akun) selalu jarak jauh agar sesi yang
  sudah logout ditolak saat itu juga.
Catatan: seperti JWT pada umumnya, token yang di-logout tetap sah sampai `exp`.
"""
from __future__ import annotations

import asyncio
import base64
import json
import time
from typing import Any, Callable
from uuid import UUID

import httpx
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.asymmetric.utils import encode_dss_signature

from app.core.auth_errors import InvalidAccessToken
from app.core.request_timing import timed
from app.infrastructure.auth.supabase_token_verifier import SupabaseTokenVerifier
from app.infrastructure.http.pooled_client import pooled_client

JWKS_TTL_SECONDS = 600.0
MIN_REFRESH_INTERVAL_SECONDS = 60.0
CLOCK_SKEW_SECONDS = 5


class _UseRemote(Exception):
    """Token tidak bisa diputuskan secara lokal; pakai verifikasi jarak jauh."""


def _b64url(data: str) -> bytes:
    return base64.urlsafe_b64decode(data + "=" * (-len(data) % 4))


def _public_key(jwk: dict[str, Any]) -> ec.EllipticCurvePublicKey | None:
    if jwk.get("kty") != "EC" or jwk.get("crv") != "P-256" or jwk.get("use", "sig") != "sig":
        return None
    try:
        x = int.from_bytes(_b64url(jwk["x"]), "big")
        y = int.from_bytes(_b64url(jwk["y"]), "big")
        return ec.EllipticCurvePublicNumbers(x, y, ec.SECP256R1()).public_key()
    except (KeyError, ValueError, TypeError):
        return None


class SupabaseJwksTokenVerifier:
    def __init__(self, base_url: str, public_key: str, *, remote: SupabaseTokenVerifier | None = None,
                 clock: Callable[[], float] = time.time):
        self.base_url = base_url.rstrip("/")
        self._remote = remote or SupabaseTokenVerifier(base_url, public_key)
        self._clock = clock
        self._keys: dict[str, ec.EllipticCurvePublicKey] = {}
        self._fetched_at = float("-inf")
        self._lock = asyncio.Lock()

    async def verify(self, token: str) -> str:
        try:
            with timed("auth"):
                return await self._verify_locally(token)
        except _UseRemote:
            with timed("auth_remote"):
                return await self._remote.verify(token)

    async def verify_recent_authentication(self, token: str, max_age_seconds: int = 300) -> str:
        return await self._remote.verify_recent_authentication(token, max_age_seconds=max_age_seconds)

    async def _verify_locally(self, token: str) -> str:
        try:
            header_b64, payload_b64, signature_b64 = token.split(".")
            header = json.loads(_b64url(header_b64))
            claims = json.loads(_b64url(payload_b64))
            signature = _b64url(signature_b64)
        except (ValueError, TypeError, UnicodeDecodeError):
            raise InvalidAccessToken() from None
        if not isinstance(header, dict) or not isinstance(claims, dict):
            raise InvalidAccessToken()
        if header.get("alg") != "ES256" or not isinstance(header.get("kid"), str):
            raise _UseRemote()
        key = await self._key_for(header["kid"])
        if len(signature) != 64:
            raise InvalidAccessToken()
        der = encode_dss_signature(int.from_bytes(signature[:32], "big"), int.from_bytes(signature[32:], "big"))
        try:
            key.verify(der, f"{header_b64}.{payload_b64}".encode("ascii"), ec.ECDSA(hashes.SHA256()))
        except InvalidSignature:
            raise InvalidAccessToken() from None
        return self._subject(claims)

    def _subject(self, claims: dict[str, Any]) -> str:
        exp = claims.get("exp")
        if not isinstance(exp, (int, float)) or isinstance(exp, bool):
            raise InvalidAccessToken()
        if exp + CLOCK_SKEW_SECONDS <= self._clock():
            raise InvalidAccessToken()
        audience = claims.get("aud")
        audiences = audience if isinstance(audience, list) else [audience]
        if "authenticated" not in audiences:
            raise InvalidAccessToken()
        try:
            return str(UUID(str(claims["sub"])))
        except (KeyError, ValueError):
            raise InvalidAccessToken() from None

    async def _key_for(self, kid: str) -> ec.EllipticCurvePublicKey:
        now = self._clock()
        key = self._keys.get(kid)
        if key is not None and now - self._fetched_at < JWKS_TTL_SECONDS:
            return key
        async with self._lock:
            key = self._keys.get(kid)
            fresh = self._clock() - self._fetched_at < MIN_REFRESH_INTERVAL_SECONDS
            if not fresh:
                await self._refresh()
                key = self._keys.get(kid)
        if key is None:
            raise _UseRemote()
        return key

    async def _refresh(self) -> None:
        try:
            async with pooled_client(timeout=5.0, label="jwks") as client:
                response = await client.get(f"{self.base_url}/auth/v1/.well-known/jwks.json")
            response.raise_for_status()
            keys = {jwk["kid"]: pub for jwk in response.json().get("keys", [])
                    if isinstance(jwk, dict) and isinstance(jwk.get("kid"), str)
                    and (pub := _public_key(jwk)) is not None}
        except (httpx.HTTPError, ValueError, TypeError, AttributeError):
            return  # kunci lama tetap dipakai; kid tak dikenal -> verifikasi jarak jauh
        self._keys = keys
        self._fetched_at = self._clock()

"""Opt-in SATUSEHAT FHIR R4 HTTP client.

No application route calls this client by default. Sending a clinical resource
requires explicit enablement and approved partner credentials.
"""

from __future__ import annotations

import time
import re
from typing import Any, Mapping, Optional
from urllib.parse import urljoin

import httpx

from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError


_ENVIRONMENTS = {
    "sandbox": {
        "oauth": "https://api-satusehat-stg.dto.kemkes.go.id/oauth2/v1/",
        "fhir": "https://api-satusehat-stg.dto.kemkes.go.id/fhir-r4/v1/",
    },
    "production": {
        "oauth": "https://api-satusehat.kemkes.go.id/oauth2/v1/",
        "fhir": "https://api-satusehat.kemkes.go.id/fhir-r4/v1/",
    },
}
_ALLOWED_RESOURCES = {
    "Patient", "Practitioner", "Organization", "Location", "Encounter",
    "Observation", "DiagnosticReport", "ServiceRequest", "MedicationRequest",
}


class SatusehatClient:
    """Small transport adapter; resource conformance remains use-case specific."""

    def __init__(self, http_client: Optional[httpx.AsyncClient] = None):
        settings = get_settings()
        if not settings.SATUSEHAT_ENABLED:
            raise ThirdPartyServiceError("Integrasi SATUSEHAT belum diaktifkan.")
        env = settings.SATUSEHAT_ENVIRONMENT.strip().lower()
        endpoints = _ENVIRONMENTS.get(env)
        if not endpoints:
            raise ThirdPartyServiceError("SATUSEHAT_ENVIRONMENT harus sandbox atau production.")
        if not settings.SATUSEHAT_CLIENT_ID or not settings.SATUSEHAT_CLIENT_SECRET:
            raise ThirdPartyServiceError("Kredensial partner SATUSEHAT belum lengkap.")
        if not settings.SATUSEHAT_ORGANIZATION_ID:
            raise ThirdPartyServiceError("Organization ID SATUSEHAT belum dikonfigurasi.")

        self._client_id = settings.SATUSEHAT_CLIENT_ID
        self._client_secret = settings.SATUSEHAT_CLIENT_SECRET
        self.organization_id = settings.SATUSEHAT_ORGANIZATION_ID.strip()
        self._oauth_base = endpoints["oauth"]
        self._fhir_base = endpoints["fhir"]
        self._http = http_client or httpx.AsyncClient(
            timeout=httpx.Timeout(20.0, connect=5.0),
            follow_redirects=False,
        )
        self._owns_http = http_client is None
        self._access_token: Optional[str] = None
        self._token_expires_at = 0.0

    async def close(self) -> None:
        if self._owns_http:
            await self._http.aclose()

    async def _get_access_token(self) -> str:
        if self._access_token and time.monotonic() < self._token_expires_at:
            return self._access_token
        try:
            response = await self._http.post(
                urljoin(self._oauth_base, "accesstoken"),
                params={"grant_type": "client_credentials"},
                data={"client_id": self._client_id, "client_secret": self._client_secret},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
            )
            response.raise_for_status()
            payload = response.json()
            token = payload.get("access_token")
            expires_in = int(payload.get("expires_in", 0))
            if not isinstance(token, str) or not token or expires_in <= 0:
                raise ValueError("Respons token tidak memiliki access_token/expires_in yang valid.")
        except Exception as exc:
            # Never include the response body or credentials in error/log text.
            raise ThirdPartyServiceError("Autentikasi SATUSEHAT gagal.") from exc
        self._access_token = token
        self._token_expires_at = time.monotonic() + max(0, expires_in - 60)
        return token

    async def request_resource(
        self,
        method: str,
        resource_type: str,
        *,
        resource_id: Optional[str] = None,
        params: Optional[Mapping[str, str]] = None,
        payload: Optional[Mapping[str, Any]] = None,
    ) -> dict:
        """Read or create one resource. No retries are used for writes."""
        method = method.upper()
        if method not in {"GET", "POST"}:
            raise ValueError("SATUSEHAT client hanya mendukung GET dan POST.")
        if resource_type not in _ALLOWED_RESOURCES:
            raise ValueError("Jenis resource FHIR belum diizinkan oleh adapter.")
        if method == "GET" and payload is not None:
            raise ValueError("Payload tidak dapat dikirim untuk GET.")
        if method == "POST":
            if resource_id is not None or params:
                raise ValueError("POST FHIR tidak menerima resource_id atau query params.")
            if not isinstance(payload, Mapping) or payload.get("resourceType") != resource_type:
                raise ValueError("resourceType payload harus cocok dengan endpoint FHIR.")
        elif payload is not None:
            raise ValueError("GET FHIR tidak menerima payload.")

        path = resource_type
        if resource_id is not None:
            if method != "GET" or not re.fullmatch(r"[A-Za-z0-9.-]{1,64}", resource_id.strip()):
                raise ValueError("ID resource tidak valid untuk GET.")
            path = f"{resource_type}/{resource_id.strip()}"
        try:
            response = await self._http.request(
                method,
                urljoin(self._fhir_base, path),
                params=params,
                json=dict(payload) if payload is not None else None,
                headers={"Authorization": f"Bearer {await self._get_access_token()}"},
            )
            response.raise_for_status()
            if not response.content:
                return {}
            result = response.json()
            if not isinstance(result, dict):
                raise ValueError("Respons FHIR harus berupa object JSON.")
            return result
        except httpx.HTTPStatusError as exc:
            raise ThirdPartyServiceError(
                f"Permintaan SATUSEHAT gagal (HTTP {exc.response.status_code})."
            ) from exc
        except ThirdPartyServiceError:
            raise
        except Exception as exc:
            raise ThirdPartyServiceError("Koneksi atau respons SATUSEHAT tidak valid.") from exc

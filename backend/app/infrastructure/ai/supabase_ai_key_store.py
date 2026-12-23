"""Store kunci AI di tabel ``ai_provider_keys`` (PostgREST, sinkron, service role saja).

Sinkron dengan sengaja: dipakai dari layanan AI sinkron (urllib) dan dari CLI. Pembacaan di-cache
oleh ``AIKeyPool`` (TTL), jadi hampir semua permintaan AI tidak menyentuh jaringan di sini.
"""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

import httpx

from app.application.ports.ai_key_store import StoredKey
from app.core.supabase_credentials import is_service_key

TABLE = "ai_provider_keys"
_TIME_FIELDS = {"cooldown_until", "last_error_at", "last_used_at"}
_COLUMNS = "id,provider,label,key_ciphertext,key_hash,key_hint,status,priority,cooldown_until,consecutive_failures"


def _to_epoch(value: Any) -> float:
    if not value:
        return 0.0
    return datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp()


def _to_iso(value: Any) -> str | None:
    return None if value is None else datetime.fromtimestamp(float(value), tz=timezone.utc).isoformat()


def row_to_key(row: dict[str, Any]) -> StoredKey:
    return StoredKey(
        id=str(row["id"]), provider=row["provider"], ciphertext=row["key_ciphertext"],
        key_hash=row["key_hash"], priority=int(row.get("priority") or 100),
        status=row.get("status") or "active", cooldown_until=_to_epoch(row.get("cooldown_until")),
        failures=int(row.get("consecutive_failures") or 0), label=row.get("label") or "",
        hint=row.get("key_hint") or "")


class SupabaseAIKeyStore:
    def __init__(self, base_url: str, service_key: str, timeout: float = 5.0):
        self._base = base_url.rstrip("/")
        self._timeout = timeout
        self._headers = {"apikey": service_key, "Content-Type": "application/json"}
        if not service_key.startswith("sb_secret_"):
            self._headers["Authorization"] = f"Bearer {service_key}"
        self.configured = bool(self._base and is_service_key(service_key))

    def _url(self) -> str:
        return f"{self._base}/rest/v1/{TABLE}"

    def list_keys(self) -> list[StoredKey]:
        if not self.configured:
            return []
        resp = httpx.get(self._url(), headers=self._headers, timeout=self._timeout,
                         params={"select": _COLUMNS, "order": "created_at.asc"})
        resp.raise_for_status()
        return [row_to_key(r) for r in resp.json()]

    def update_key(self, key_id: str, fields: dict[str, Any]) -> None:
        if not self.configured:
            return
        body = {k: (_to_iso(v) if k in _TIME_FIELDS else v) for k, v in fields.items()}
        body["updated_at"] = _to_iso(datetime.now(timezone.utc).timestamp())
        resp = httpx.patch(self._url(), headers=self._headers, timeout=self._timeout,
                           params={"id": f"eq.{key_id}"}, json=body)
        resp.raise_for_status()

    # ─── dipakai CLI `keys` ────────────────────────────────────────────────────
    def insert_key(self, provider: str, ciphertext: str, key_hash: str, hint: str, label: str) -> None:
        resp = httpx.post(self._url(), headers=self._headers, timeout=self._timeout, json={
            "provider": provider, "key_ciphertext": ciphertext, "key_hash": key_hash,
            "key_hint": hint, "label": label})
        resp.raise_for_status()

    def delete_key(self, key_id: str) -> None:
        resp = httpx.delete(self._url(), headers=self._headers, timeout=self._timeout,
                            params={"id": f"eq.{key_id}"})
        resp.raise_for_status()

"""Pool kunci API AI: rotasi round-robin, cooldown, dan penandaan kunci mati. Tanpa I/O langsung.

Kunci berasal dari dua sumber yang digabung: tabel ``ai_provider_keys`` (lewat ``AIKeyStore``,
didekripsi oleh ``decrypt`` yang disuntik) dan kunci konfigurasi/env. Tabel kosong atau tak terjangkau
berarti pool jatuh ke kunci env saja, jadi lokal dan CI tanpa database kunci tetap bekerja.
"""
from __future__ import annotations

import hashlib
import logging
import threading
import time
from collections.abc import Callable, Sequence
from dataclasses import dataclass
from typing import Any

from app.application.ports.ai_key_store import AIKeyStore, StoredKey
from app.domain.services.ai_routing import OK, Outcome, Verdict, classify_http

logger = logging.getLogger("healty.ai_keys")

Decrypt = Callable[[str, str], str]          # (ciphertext, provider) -> kunci polos
EnvKeys = Callable[[str], Sequence[str]]     # provider -> kunci dari env/konfigurasi
RETRY_AFTER_FAILED_REFRESH = 30.0
USE_WRITE_INTERVAL = 60.0


def key_fingerprint(secret: str) -> str:
    """Sidik jari tetap sebuah kunci (juga disimpan di kolom ``key_hash``); bukan kunci itu sendiri."""
    return hashlib.sha256(secret.encode("utf-8")).hexdigest()


@dataclass(frozen=True)
class KeyLease:
    provider: str
    secret: str
    key_id: str | None     # None = kunci env/konfigurasi (state hanya di memori)
    ref: str               # sidik jari: identitas state


@dataclass
class _Entry:
    secret: str
    ref: str
    key_id: str | None
    priority: int = 100
    status: str = "active"
    cooldown_until: float = 0.0
    failures: int = 0
    last_use_write: float = 0.0


class AIKeyPool:
    def __init__(self, store: AIKeyStore | None, decrypt: Decrypt, env_keys: EnvKeys,
                 clock: Callable[[], float] = time.time, ttl: float = 60.0):
        self._store, self._decrypt, self._env_keys = store, decrypt, env_keys
        self._clock, self._ttl = clock, ttl
        self._lock = threading.RLock()
        self._loaded_at = float("-inf")
        self._db: dict[str, list[_Entry]] = {}
        self._env: dict[tuple[str, str], _Entry] = {}
        self._undecryptable: dict[str, int] = {}
        self._cursor: dict[str, int] = {}

    # ─── muat dari tabel ──────────────────────────────────────────────────────

    def refresh_if_stale(self) -> None:
        if self._store is None or self._clock() - self._loaded_at < self._ttl:
            return
        try:
            rows = self._store.list_keys()
        except Exception as exc:  # database mati tidak boleh mematikan AI: pakai cache lama / env
            logger.warning("Tabel kunci AI tidak terbaca (%s); memakai cache dan kunci env.", type(exc).__name__)
            self._loaded_at = self._clock() - self._ttl + RETRY_AFTER_FAILED_REFRESH
            return
        with self._lock:
            self._rebuild(rows)
            self._loaded_at = self._clock()

    def _rebuild(self, rows: list[StoredKey]) -> None:
        local = {e.ref: e for entries in self._db.values() for e in entries}
        self._db, self._undecryptable = {}, {}
        for row in rows:
            if row.status == "disabled":
                continue
            try:
                secret = self._decrypt(row.ciphertext, row.provider)
            except Exception:
                self._undecryptable[row.provider] = self._undecryptable.get(row.provider, 0) + 1
                logger.error("Kunci AI %s (%s) tidak bisa didekripsi: DATA_ENCRYPTION_KEY berbeda?",
                             row.id, row.provider)
                continue
            known = local.get(row.key_hash)
            cooldown = max(row.cooldown_until, known.cooldown_until if known else 0.0)
            self._db.setdefault(row.provider, []).append(_Entry(
                secret=secret, ref=row.key_hash, key_id=row.id, priority=row.priority,
                status=row.status, cooldown_until=cooldown, failures=row.failures,
                last_use_write=known.last_use_write if known else 0.0))

    # ─── pemilihan ────────────────────────────────────────────────────────────

    def _entries(self, provider: str, extra_keys: Sequence[str]) -> list[_Entry]:
        entries = list(self._db.get(provider, []))
        seen = {e.ref for e in entries}
        for secret in (*self._env_keys(provider), *extra_keys):
            ref = key_fingerprint(secret)
            if ref in seen or not secret:
                continue
            seen.add(ref)
            entries.append(self._env.setdefault((provider, ref), _Entry(secret=secret, ref=ref, key_id=None)))
        return entries

    def leases(self, provider: str, extra_keys: Sequence[str] = ()) -> list[KeyLease]:
        """Kunci yang boleh dicoba sekarang, berurutan: prioritas terendah dulu, round-robin di dalamnya."""
        self.refresh_if_stale()
        now = self._clock()
        with self._lock:
            ready = [e for e in self._entries(provider, extra_keys)
                     if e.status == "active" and e.cooldown_until <= now]
            if not ready:
                return []
            ready.sort(key=lambda e: e.priority)
            best = [e for e in ready if e.priority == ready[0].priority]
            rest = [e for e in ready if e.priority != ready[0].priority]
            start = self._cursor.get(provider, 0) % len(best)
            self._cursor[provider] = self._cursor.get(provider, 0) + 1
            ordered = best[start:] + best[:start] + rest
        return [KeyLease(provider, e.secret, e.key_id, e.ref) for e in ordered]

    def has_keys(self, provider: str, extra_keys: Sequence[str] = ()) -> bool:
        """Ada kunci yang belum ditandai mati/nonaktif (walau sedang cooldown)?"""
        self.refresh_if_stale()
        with self._lock:
            return any(e.status == "active" for e in self._entries(provider, extra_keys))

    @property
    def has_store(self) -> bool:
        """Pool terhubung ke tabel kunci (kunci bisa ditambahkan kapan saja tanpa restart)."""
        return self._store is not None

    def active_secrets(self, provider: str) -> list[str]:
        """Semua kunci aktif tabel (juga yang sedang cooldown); tidak menggeser urutan round-robin."""
        self.refresh_if_stale()
        with self._lock:
            return [e.secret for e in self._db.get(provider, []) if e.status == "active"]

    def has_stored_keys(self, provider: str) -> bool:
        """Ada kunci aktif di TABEL (bukan env)? Dipakai layanan yang sudah menilai kunci env sendiri."""
        self.refresh_if_stale()
        with self._lock:
            return any(e.status == "active" for e in self._db.get(provider, []))

    # ─── pelaporan hasil ──────────────────────────────────────────────────────

    def judge(self, lease: KeyLease, status: int, retry_after: float | None = None, body: str = "") -> Outcome:
        entry = self._find(lease)
        return classify_http(status, retry_after, body, entry.failures if entry else 0)

    def report(self, lease: KeyLease, outcome: Outcome) -> None:
        with self._lock:
            entry = self._find(lease)
            if entry is None:
                return
            fields = self._apply(entry, outcome)
        if fields and entry.key_id:
            self._persist(entry.key_id, fields)

    def _find(self, lease: KeyLease) -> _Entry | None:
        with self._lock:
            for entry in self._db.get(lease.provider, []):
                if entry.ref == lease.ref:
                    return entry
            return self._env.get((lease.provider, lease.ref))

    def _apply(self, entry: _Entry, outcome: Outcome) -> dict[str, Any]:
        now = self._clock()
        if outcome.verdict is Verdict.OK:
            dirty = entry.failures or entry.cooldown_until or now - entry.last_use_write >= USE_WRITE_INTERVAL
            entry.failures, entry.cooldown_until = 0, 0.0
            if not dirty:
                return {}
            entry.last_use_write = now
            return {"consecutive_failures": 0, "cooldown_until": None, "last_use": now}
        if outcome.verdict is Verdict.CLIENT_ERROR:
            return {}
        entry.failures += 1
        fields: dict[str, Any] = {"consecutive_failures": entry.failures,
                                  "last_error_code": outcome.status_code, "last_error_at": now}
        if outcome.verdict is Verdict.INVALID:
            entry.status = "invalid"
            fields["status"] = "invalid"
            logger.error("Kunci AI %s ditolak penyedia (HTTP %s) dan dinonaktifkan.",
                         entry.key_id or "env", outcome.status_code)
        else:
            entry.cooldown_until = now + outcome.cooldown_seconds
            fields["cooldown_until"] = entry.cooldown_until
        return fields

    def _persist(self, key_id: str, fields: dict[str, Any]) -> None:
        if self._store is None:
            return
        if "last_use" in fields:
            fields["last_used_at"] = fields.pop("last_use")
        try:
            self._store.update_key(key_id, fields)
        except Exception as exc:
            logger.warning("Status kunci AI gagal disimpan (%s); tetap berlaku di memori.", type(exc).__name__)

    # ─── status untuk /ready dan CLI ──────────────────────────────────────────

    def snapshot(self, providers: Sequence[str]) -> dict[str, dict[str, int]]:
        self.refresh_if_stale()
        now = self._clock()
        result: dict[str, dict[str, int]] = {}
        with self._lock:
            for provider in providers:
                entries = self._entries(provider, ())
                result[provider] = {
                    "active": sum(1 for e in entries if e.status == "active" and e.cooldown_until <= now),
                    "cooling": sum(1 for e in entries if e.status == "active" and e.cooldown_until > now),
                    "invalid": sum(1 for e in entries if e.status == "invalid"),
                    "undecryptable": self._undecryptable.get(provider, 0),
                }
        return result


__all__ = ["AIKeyPool", "KeyLease", "key_fingerprint", "OK"]

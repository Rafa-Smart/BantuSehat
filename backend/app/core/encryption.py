"""Application-level authenticated encryption (AES-256-GCM) with key rotation."""

from __future__ import annotations

import base64
import json
import os
from typing import Any

from cryptography.exceptions import InvalidTag
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

ENC_PREFIX = "enc:"


class EncryptionError(RuntimeError):
    """Raised when encryption/decryption fails or keys are unavailable (fail-closed)."""


class DataEncryptor:
    """Versioned AES-256-GCM encryptor supporting key rotation and fail-closed decryption."""

    def __init__(self, keys: dict[str, bytes] | None = None, active_key_id: str | None = None):
        self._keys: dict[str, bytes] = {}
        for kid, raw in (keys or {}).items():
            if not kid or ":" in kid:
                raise EncryptionError("Format key_id enkripsi tidak valid.")
            if len(raw) != 32:
                raise EncryptionError(f"Kunci enkripsi '{kid}' harus 32 byte (AES-256).")
            self._keys[kid] = raw

        if active_key_id and active_key_id in self._keys:
            self._active_key_id = active_key_id
        elif self._keys:
            self._active_key_id = list(self._keys.keys())[-1]
        else:
            self._active_key_id = ""

    @classmethod
    def from_settings(cls, settings: Any) -> "DataEncryptor":
        keys: dict[str, bytes] = {}
        raw_map = getattr(settings, "DATA_ENCRYPTION_KEYS", "") or ""
        if raw_map.strip():
            try:
                parsed = json.loads(raw_map)
                if not isinstance(parsed, dict):
                    raise ValueError
                for kid, b64 in parsed.items():
                    keys[str(kid)] = _decode_key(str(b64))
            except Exception as exc:
                raise EncryptionError("DATA_ENCRYPTION_KEYS tidak valid.") from exc

        single = getattr(settings, "DATA_ENCRYPTION_KEY", "") or ""
        if single.strip():
            if ":" in single:
                kid, b64 = single.split(":", 1)
                keys.setdefault(kid.strip(), _decode_key(b64.strip()))
            else:
                keys.setdefault("v1", _decode_key(single.strip()))

        active = (getattr(settings, "DATA_ENCRYPTION_ACTIVE_KEY_ID", "") or "").strip() or None
        return cls(keys=keys, active_key_id=active)

    @property
    def is_configured(self) -> bool:
        return bool(self._active_key_id and self._active_key_id in self._keys)

    @property
    def active_key_id(self) -> str:
        return self._active_key_id

    @staticmethod
    def is_encrypted(value: Any) -> bool:
        return isinstance(value, str) and value.startswith(ENC_PREFIX)

    def encrypt_text(self, plaintext: str, aad: str = "") -> str:
        if not self.is_configured:
            raise EncryptionError("Kunci enkripsi aplikasi belum dikonfigurasi.")
        key = self._keys[self._active_key_id]
        nonce = os.urandom(12)
        aad_bytes = aad.encode("utf-8") if aad else None
        ct = AESGCM(key).encrypt(nonce, plaintext.encode("utf-8"), aad_bytes)
        return (
            f"{ENC_PREFIX}{self._active_key_id}:"
            f"{base64.urlsafe_b64encode(nonce).decode('ascii')}:"
            f"{base64.urlsafe_b64encode(ct).decode('ascii')}"
        )

    def decrypt_text(self, token: str, aad: str = "") -> str:
        if not self.is_encrypted(token):
            raise EncryptionError("Format data terenkripsi tidak valid.")
        parts = token.split(":", 3)
        if len(parts) != 4:
            raise EncryptionError("Header data terenkripsi rusak.")
        _, key_id, nonce_b64, ct_b64 = parts
        key = self._keys.get(key_id)
        if key is None:
            raise EncryptionError(f"Kunci dekripsi '{key_id}' tidak tersedia.")
        try:
            nonce = base64.urlsafe_b64decode(nonce_b64.encode("ascii"))
            ct = base64.urlsafe_b64decode(ct_b64.encode("ascii"))
            aad_bytes = aad.encode("utf-8") if aad else None
            pt = AESGCM(key).decrypt(nonce, ct, aad_bytes)
            return pt.decode("utf-8")
        except (InvalidTag, ValueError, UnicodeDecodeError) as exc:
            raise EncryptionError("Dekripsi data gagal atau data telah dimodifikasi.") from exc

    def encrypt_json(self, payload: dict[str, Any], aad: str = "") -> str:
        serialized = json.dumps(payload, separators=(",", ":"), ensure_ascii=False, sort_keys=True)
        return self.encrypt_text(serialized, aad=aad)

    def decrypt_json(self, token: str, aad: str = "") -> dict[str, Any]:
        raw = self.decrypt_text(token, aad=aad)
        try:
            data = json.loads(raw)
        except json.JSONDecodeError as exc:
            raise EncryptionError("Payload JSON terenkripsi tidak valid.") from exc
        if not isinstance(data, dict):
            raise EncryptionError("Payload JSON terenkripsi harus berupa objek.")
        return data


def _decode_key(b64_value: str) -> bytes:
    try:
        raw = base64.urlsafe_b64decode(b64_value.encode("ascii"))
        if len(raw) == 32:
            return raw
    except Exception:
        pass
    try:
        raw = base64.b64decode(b64_value.encode("ascii"))
        if len(raw) == 32:
            return raw
    except Exception as exc:
        raise EncryptionError("Kunci enkripsi tidak dapat didekode sebagai 32-byte base64.") from exc
    raise EncryptionError("Kunci enkripsi harus tepat 32 byte (AES-256).")

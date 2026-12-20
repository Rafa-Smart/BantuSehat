"""Buat nilai internal yang tidak perlu diambil dari luar.

Aturan utama: nilai yang sudah terisi tidak pernah ditimpa. Mengganti
DATA_ENCRYPTION_KEY membuat data medis terenkripsi tidak bisa dibaca lagi.
"""
from __future__ import annotations

import base64
import os
import secrets
import subprocess
from pathlib import Path

from .catalog import AUTO_SECRETS
from .envfile import is_placeholder

DEFAULT_GEMINI_MODEL = "gemini-2.5-flash"

# Dijalankan dengan Python .venv karena butuh paket cryptography.
# Kunci privat ditulis satu baris (base64url mentah); pywebpush menerimanya.
_VAPID_CODE = """
import base64
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import ec
k = ec.generate_private_key(ec.SECP256R1())
raw = k.private_numbers().private_value.to_bytes(32, "big")
pub = k.public_key().public_bytes(serialization.Encoding.X962,
                                  serialization.PublicFormat.UncompressedPoint)
enc = lambda b: base64.urlsafe_b64encode(b).rstrip(b"=").decode()
print(enc(pub))
print(enc(raw))
"""


def _vapid_pair(python: Path) -> tuple[str, str] | None:
    try:
        out = subprocess.run([str(python), "-c", _VAPID_CODE], capture_output=True,
                             text=True, timeout=60, check=True).stdout.split()
    except (OSError, subprocess.SubprocessError):
        return None
    return (out[0], out[1]) if len(out) == 2 else None


def generate_missing(env: dict[str, str], venv_python: Path | None) -> tuple[dict[str, str], list[str]]:
    """Kembalikan (nilai baru untuk ditulis, catatan untuk pengguna)."""
    values: dict[str, str] = {}
    notes: list[str] = []

    if is_placeholder(env.get("DATA_ENCRYPTION_KEY")) and is_placeholder(env.get("DATA_ENCRYPTION_KEYS")):
        values["DATA_ENCRYPTION_KEY"] = base64.urlsafe_b64encode(os.urandom(32)).decode()

    for key in AUTO_SECRETS:
        if is_placeholder(env.get(key)):
            values[key] = secrets.token_urlsafe(32)

    if is_placeholder(env.get("GEMINI_MODEL")):
        values["GEMINI_MODEL"] = DEFAULT_GEMINI_MODEL

    has_pub = not is_placeholder(env.get("WEB_PUSH_VAPID_PUBLIC_KEY"))
    has_priv = not is_placeholder(env.get("WEB_PUSH_VAPID_PRIVATE_KEY"))
    if not has_pub and not has_priv:
        pair = _vapid_pair(venv_python) if venv_python and venv_python.exists() else None
        if pair:
            values["WEB_PUSH_VAPID_PUBLIC_KEY"], values["WEB_PUSH_VAPID_PRIVATE_KEY"] = pair
        else:
            notes.append("Kunci VAPID (Web Push) belum dibuat: dependensi backend belum terpasang. "
                         "Jalankan ulang ./bantusehat setup setelah instalasi selesai.")
    elif has_pub != has_priv:
        notes.append("Hanya satu dari pasangan kunci VAPID yang terisi. Tidak diubah; "
                     "kosongkan keduanya agar dibuat ulang otomatis.")
    return values, notes

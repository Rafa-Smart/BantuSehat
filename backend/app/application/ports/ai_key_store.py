"""Port penyimpanan kunci API penyedia AI (tabel ``ai_provider_keys``)."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class StoredKey:
    """Satu baris tabel. ``ciphertext`` masih terenkripsi; ``cooldown_until`` = detik epoch (0 = tidak ada)."""
    id: str
    provider: str
    ciphertext: str
    key_hash: str
    priority: int = 100
    status: str = "active"
    cooldown_until: float = 0.0
    failures: int = 0
    label: str = ""
    hint: str = ""


class AIKeyStore(Protocol):
    def list_keys(self) -> list[StoredKey]:
        """Semua kunci semua penyedia. Boleh melempar bila database tak terjangkau; pool menanganinya."""

    def update_key(self, key_id: str, fields: dict[str, Any]) -> None:
        """Perbarui status rotasi. Kolom waktu (``*_until``, ``*_at``) berupa detik epoch atau None."""

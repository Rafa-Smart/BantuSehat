"""Kandidat obat dari model, sebelum diverifikasi kode terhadap bukti dan katalog BPOM."""

from dataclasses import dataclass


@dataclass(frozen=True)
class MedicineCandidate:
    ingredient: str
    chunk_id: str
    quote: str
    rationale: str

"""Menyusun bagian O, A, P, dan ringkasan dari penafsiran per sumber, tanpa AI.

Dipakai sebagai isi cadangan saat AI tidak tersedia, sehingga catatan tetap menjelaskan arti hasil.
"""

from __future__ import annotations

from typing import List

from app.domain.entities.soap_evidence import EvidenceBundle, EvidenceItem
from app.domain.services.soap_basis import SOURCE_LABELS

from . import interpret_item
from .types import NORMAL, URGENT, WATCH

_SUBJECTIVE_SOURCES = {"consultation", "screening", "manual_note"}
_MAX_STEPS = 6
_GENERIC_STEP = "Bawa catatan ini dan hasil aslinya saat bertemu dokter; sampaikan alergi, penyakit yang sudah ada, dan obat rutin Anda."


def _label(item: EvidenceItem) -> str:
    if item.source_type == "measurement":
        return str(item.title)
    return SOURCE_LABELS.get(item.source_type, item.source_type)


def objective_text(bundle: EvidenceBundle) -> str:
    blocks: List[str] = []
    for item in bundle.items:
        if item.source_type in _SUBJECTIVE_SOURCES:
            continue
        i = interpret_item(item)
        date = str(item.captured_at)[:10]
        lines = [f"- {_label(item)} ({date}): {i.result}"]
        if i.meaning:
            lines.append(f"  Artinya: {i.meaning}")
        if i.next_step:
            lines.append(f"  Langkah: {i.next_step}")
        blocks.append("\n".join(lines))
    return "\n".join(blocks)


def subjective_lines(bundle: EvidenceBundle) -> List[str]:
    lines: List[str] = []
    for item in bundle.items:
        if item.source_type not in _SUBJECTIVE_SOURCES:
            continue
        i = interpret_item(item)
        lines.append(f"{_label(item)} ({str(item.captured_at)[:10]}): {i.result} {i.meaning}".strip())
    return lines


def _by_level(bundle: EvidenceBundle, level: str) -> List[str]:
    out: List[str] = []
    for it in bundle.items:
        i = interpret_item(it)
        if i.level == level:
            out.append(f"{_label(it)}: {i.meaning or i.result}")
    return out


def assessment_text(bundle: EvidenceBundle) -> str:
    urgent, watch, normal = _by_level(bundle, URGENT), _by_level(bundle, WATCH), _by_level(bundle, NORMAL)
    parts: List[str] = []
    if urgent:
        parts.append("Perlu ditangani segera:\n" + "\n".join(f"- {t}" for t in urgent))
    if watch:
        parts.append("Perlu diperhatikan dan sebaiknya dibahas dengan dokter:\n" + "\n".join(f"- {t}" for t in watch))
    if normal:
        parts.append("Tampak dalam batas normal:\n" + "\n".join(f"- {t}" for t in normal))
    if not parts:
        parts.append("Data yang tersimpan belum cukup untuk menandai temuan yang menonjol; dokter perlu menilai langsung.")
    parts.append("Ini rangkuman otomatis dari aturan skrining, bukan diagnosis. Dokter yang menetapkan arti akhirnya.")
    if bundle.completeness:
        parts.append("Data yang belum lengkap: " + "; ".join(bundle.completeness[:5]) + ".")
    return "\n\n".join(parts)


def plan_steps(bundle: EvidenceBundle) -> List[str]:
    ranked = sorted(bundle.items, key=lambda it: {URGENT: 0, WATCH: 1}.get(interpret_item(it).level, 2))
    steps: List[str] = []
    for item in ranked:
        step = interpret_item(item).next_step
        if step and step not in steps:
            steps.append(step)
    return steps[:_MAX_STEPS] + [_GENERIC_STEP]


def plan_text(bundle: EvidenceBundle) -> str:
    return "\n".join(f"- {s}" for s in plan_steps(bundle))


def unified_text(bundle: EvidenceBundle, entry_count: int) -> str:
    urgent, watch = _by_level(bundle, URGENT), _by_level(bundle, WATCH)
    head = f"Catatan ini disusun dari {len(bundle.items)} sumber yang Anda simpan"
    if entry_count > 1:
        head += f" (catatan ke-{entry_count} pada rekam ini)"
    if urgent:
        body = f"Ada {len(urgent)} temuan yang perlu ditangani segera: {urgent[0].split(': ', 1)[-1]}"
    elif watch:
        body = f"Ada {len(watch)} temuan yang perlu diperhatikan dan sebaiknya dibahas dengan dokter, antara lain {watch[0].split(': ', 1)[-1]}"
    else:
        body = "Tidak ada temuan yang menonjol dari data yang tersimpan"
    return f"{head}. {body} Ini rangkuman otomatis, bukan diagnosis."

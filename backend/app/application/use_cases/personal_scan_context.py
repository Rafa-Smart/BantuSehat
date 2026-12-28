"""Blok konteks chat untuk hasil scan kulit, scan luka, dan skrining klinis milik pengguna."""

from __future__ import annotations

from typing import Any

from app.application.use_cases.screening.soap_screening_explanation import screening_soap_extras
from app.application.use_cases.soap_chat_context.budget import clip
from app.domain.services.soap_scan_plain import skin_plain_for_row, wound_plain_for_row

_RISK = {"low": "rendah", "medium": "sedang", "high": "tinggi", "emergency": "darurat"}


def _plain_text(plain: dict[str, Any]) -> str:
    points = [
        f"{p.get('title')}: {p.get('text')}" if isinstance(p, dict) else str(p)
        for p in (plain.get("points") or []) if p
    ][:4]
    actions = [str(a) for a in (plain.get("actions") or []) if a][:4]
    parts = [str(plain.get("headline") or ""), str(plain.get("summary") or "")]
    if points:
        parts.append("Poin: " + "; ".join(points))
    if actions:
        parts.append("Saran: " + "; ".join(actions))
    return clip(" ".join(p for p in parts if p), 520)


def _skin_line(row: dict[str, Any]) -> str:
    risk = _RISK.get(str(row.get("risk_level") or "").lower(), row.get("risk_level") or "-")
    return (
        f"- Scan kulit {str(row.get('created_at'))[:10]}: dugaan {row.get('predicted_class') or '-'}, risiko {risk}. "
        + _plain_text(skin_plain_for_row(row))
    )


def _wound_line(row: dict[str, Any]) -> str:
    return (
        f"- Scan luka {str(row.get('created_at'))[:10]}: {row.get('wound_type') or 'luka'}, "
        f"tingkat {row.get('emergency_level') or '-'}"
        + (", ada tanda infeksi" if row.get("infection_signs") else "")
        + ". " + _plain_text(wound_plain_for_row(row))
    )


async def _screening_block(rec: dict[str, Any]) -> str:
    extras = await screening_soap_extras(str(rec.get("module_title") or rec.get("title") or ""), rec.get("answers") or {})
    plain = extras.get("plain") or {}
    risk = _RISK.get(str(rec.get("risk_level") or "").lower(), rec.get("risk_level") or "-")
    lines = [
        f"- Skrining {str(rec.get('created_at'))[:10]} ({rec.get('module_title') or rec.get('title')}): "
        f"risiko {risk}, skor {rec.get('score')}. {clip(str(rec.get('summary') or ''), 300)}",
    ]
    if plain:
        lines.append("  Penjelasan: " + _plain_text(plain))
    rules = [str(r) for r in (rec.get("triggered_rules") or []) if r][:5]
    flags = [str(r) for r in (rec.get("red_flags") or []) if r][:5]
    if rules:
        lines.append("  Aturan terpicu: " + "; ".join(rules))
    if flags:
        lines.append("  Tanda bahaya: " + "; ".join(flags))
    return "\n".join(lines)


async def scan_block(soap_repo: Any, user_id: str) -> str:
    """Hasil scan terbaru; satu sumber yang gagal dibaca tidak menggagalkan sumber lain."""
    lines: list[str] = []
    for label, loader, render in (
        ("kulit", lambda: soap_repo.get_patient_skin_records(user_id), _skin_line),
        ("luka", lambda: soap_repo.get_patient_wound_records(user_id), _wound_line),
    ):
        try:
            lines.extend(render(row) for row in (await loader())[:3])
        except Exception:  # noqa: BLE001
            lines.append(f"- Scan {label}: tidak dapat dimuat saat ini.")
    try:
        rec = await soap_repo.get_latest_screening_record(user_id)
        if rec:
            lines.append(await _screening_block(rec))
    except Exception:  # noqa: BLE001
        lines.append("- Skrining: tidak dapat dimuat saat ini.")
    return "HASIL SCAN & SKRINING TERBARU:\n" + ("\n".join(lines) if lines else "belum ada hasil scan atau skrining tersimpan.")

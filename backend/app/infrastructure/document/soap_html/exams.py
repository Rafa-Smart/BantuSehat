"""Hasil deteksi dini di HTML SOAP untuk dokter: ringkasan, nilai, dan lembar jawaban penuh per butir."""

import html
from typing import Any, Dict, List

from app.domain.services.soap_answer_sheet import is_image_cell, sanitize_answer_sheet

_CELL = "padding: 4px 8px; border: 1px solid #e2e8f0;"
_HEAD = "padding: 4px 8px; border: 1px solid #cbd5e1;"


def _esc(value: Any) -> str:
    return html.escape(str(value))


def _cell_html(cell: str) -> str:
    if is_image_cell(cell):
        return f'<img src="{cell}" alt="Gambar tes" width="96" height="96" style="display: block;">'
    return _esc(cell)


def _answer_table(section: Dict[str, Any]) -> str:
    head = "".join(f'<th style="{_HEAD}">{_esc(c)}</th>' for c in section["columns"])
    body = "".join(
        "<tr>" + "".join(f'<td style="{_CELL}">{_cell_html(cell)}</td>' for cell in row) + "</tr>"
        for row in section["rows"]
    )
    return (
        f'<div style="margin-top: 6px; font-weight: 600; font-size: 12px;">{_esc(section["title"])}</div>'
        '<table style="width: 100%; border-collapse: collapse; font-size: 11.5px; margin-bottom: 6px;">'
        f'<thead><tr style="background: #f1f5f9; text-align: left;">{head}</tr></thead><tbody>{body}</tbody></table>'
    )


def _exam_block(entry: Dict[str, Any]) -> str:
    lines = "".join(f"<li>{_esc(x)}</li>" for x in entry.get("lines") or [])
    metrics = "".join(
        f"<div><span style='color: #64748b;'>{_esc(m.get('label', ''))}:</span> <strong>{_esc(m.get('value', ''))}</strong></div>"
        for m in entry.get("metrics") or []
        if isinstance(m, dict)
    )
    sheet = "".join(_answer_table(s) for s in sanitize_answer_sheet({"sections": entry.get("answer_sheet") or []}))
    return (
        '<div style="background: #f8fafc; border-left: 4px solid #0ea5e9; padding: 8px 12px; margin-bottom: 8px; border-radius: 4px; font-size: 12.5px;">'
        f'<strong>{_esc(entry.get("title", ""))}</strong>'
        f'<ul style="margin: 4px 0 4px 16px; padding: 0;">{lines}</ul>'
        f'<div style="font-size: 12px;">{metrics}</div>{sheet}</div>'
    )


def render_exams(structured: List[Dict[str, Any]]) -> str:
    """Satu blok per pemeriksaan terstruktur (deteksi dini); kosong bila tidak ada."""
    return "".join(_exam_block(e) for e in structured if isinstance(e, dict))

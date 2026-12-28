"""Bagian kartu pemeriksaan di HTML SOAP: ringkasan awam, tabel lab, dan ringkasan pemeriksaan."""

from typing import Any, Dict, List

from app.infrastructure.document.soap_html.common import LEVEL_LABEL, bullet_list, chip, esc


def plain_block(plain: Any) -> str:
    """Penjelasan bahasa sehari-hari hasil scan (judul, ringkasan, poin, langkah, tanda bahaya)."""
    if not isinstance(plain, dict) or not (plain.get("headline") or plain.get("summary")):
        return ""
    points = "".join(
        f"<li><strong>{esc(p.get('title', ''))}</strong> {esc(p.get('text', ''))}</li>"
        for p in plain.get("points") or [] if isinstance(p, dict) and p.get("text")
    )
    actions = bullet_list(plain.get("actions") or [])
    warnings = bullet_list(plain.get("warning_signs") or [])
    return (
        f'<div class="plain level-{esc(plain.get("level", "tenang"))}">'
        f'{chip(str(plain.get("level", "tenang")))} <strong>{esc(plain.get("headline", ""))}</strong>'
        f'<p>{esc(plain.get("summary", ""))}</p>'
        + (f"<ul>{points}</ul>" if points else "")
        + (f'<div class="sub-label">Yang bisa dilakukan</div>{actions}' if actions else "")
        + (f'<div class="sub-label danger">Tanda bahaya</div>{warnings}' if warnings else "")
        + "</div>"
    )


def lab_rows_table(rows: List[Dict[str, Any]]) -> str:
    if not rows:
        return ""
    body = "".join(
        "<tr>"
        f"<td><strong>{esc(r.get('name', ''))}</strong></td>"
        f"<td>{esc((str(r.get('value') or '') + ' ' + str(r.get('unit') or '')).strip() or '-')}</td>"
        f"<td>{esc((str(r.get('ref') or '') + ' ' + str(r.get('unit') or '')).strip() or 'Tidak tercantum')}</td>"
        f"<td>{chip(str(r.get('level', 'info')), str(r.get('status_label', '')))}</td></tr>"
        for r in rows
    )
    return (
        '<table class="data"><thead><tr><th>Pemeriksaan</th><th>Hasil</th><th>Batas normal</th><th>Keterangan</th></tr></thead>'
        f"<tbody>{body}</tbody></table>"
    )


def overview_block(items: List[Dict[str, str]]) -> str:
    if not items:
        return ""
    rows = "".join(
        f'<div class="block"><div>{chip(i["level"])} <strong>{esc(i["title"])}</strong></div><p>{esc(i["text"])}</p></div>'
        for i in items
    )
    return f'<div class="sub-label">Ringkasan pemeriksaan</div>{rows}'


def status_chip(status: Any) -> str:
    level = str(status or "info")
    return chip(level, LEVEL_LABEL.get(level, "Informasi"))

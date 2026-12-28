"""Hasil deteksi dini di HTML SOAP untuk dokter: ringkasan, nilai, dan lembar jawaban penuh per butir."""

from typing import Any, Dict, List

from app.domain.services.soap_answer_sheet import is_image_cell, parse_tone_cell, sanitize_answer_sheet, tone_label
from app.domain.services.soap_lab_group import group_lab_entries
from app.infrastructure.document.soap_html.common import esc
from app.infrastructure.document.soap_html.exam_plain import lab_rows_table, plain_block, status_chip


def _esc(value: Any) -> str:
    return esc(value)


# Memutar ulang nada dari angkanya (Hz, telinga, dB relatif) di peramban dokter; hanya disisipkan bila ada sel nada.
_TONE_SCRIPT = (
    "<script>(function(){var c;var B={250:18.5,500:4.5,1000:0,2000:2,4000:2.5,6000:8.5,8000:6};"
    "document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-tone]');if(!b)return;"
    "var p=b.getAttribute('data-tone').split(':');var hz=+p[0],ear=p[1],db=+p[2];"
    "var A=window.AudioContext||window.webkitAudioContext;if(!A)return;c=c||new A();if(c.resume)c.resume();"
    "var t=c.currentTime,a=Math.max(0.0005,Math.min(0.9,0.25*Math.pow(10,(db+(B[hz]||0))/20)));"
    "var o=c.createOscillator(),g=c.createGain();o.type='sine';o.frequency.value=hz;"
    "g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(a,t+0.03);"
    "g.gain.setValueAtTime(a,t+0.77);g.gain.exponentialRampToValueAtTime(0.0001,t+0.8);o.connect(g);"
    "if(c.createStereoPanner){var s=c.createStereoPanner();s.pan.value=ear==='right'?1:-1;g.connect(s);s.connect(c.destination);}"
    "else{g.connect(c.destination);}o.start(t);o.stop(t+0.8);});})();</script>"
)


def _cell_html(cell: str) -> str:
    tone = parse_tone_cell(cell)
    if tone:
        hz, ear, db = tone
        return (
            f'<button type="button" data-tone="{hz}:{ear}:{db:g}" '
            'style="cursor: pointer; border: 1px solid #bae6fd; background: #f0f9ff; border-radius: 6px; padding: 2px 8px;">'
            f"&#9654; {_esc(tone_label(tone))}</button>"
        )
    if is_image_cell(cell):
        return f'<img src="{cell}" alt="Gambar tes" width="96" height="96" style="display: block;">'
    return _esc(cell)


def _answer_table(section: Dict[str, Any]) -> str:
    head = "".join(f"<th>{_esc(c)}</th>" for c in section["columns"])
    body = "".join(
        "<tr>" + "".join(f"<td>{_cell_html(cell)}</td>" for cell in row) + "</tr>"
        for row in section["rows"]
    )
    return (
        f'<div class="sub-label">{_esc(section["title"])}</div>'
        f'<table class="data"><thead><tr>{head}</tr></thead><tbody>{body}</tbody></table>'
    )


def _exam_block(entry: Dict[str, Any]) -> str:
    lines = "".join(f"<li>{_esc(x)}</li>" for x in entry.get("lines") or [])
    metrics = "".join(
        f"<div><span class='note'>{_esc(m.get('label', ''))}:</span> <strong>{_esc(m.get('value', ''))}</strong></div>"
        for m in entry.get("metrics") or []
        if isinstance(m, dict)
    )
    sheet = "".join(_answer_table(s) for s in sanitize_answer_sheet({"sections": entry.get("answer_sheet") or []}))
    captured = f'<div class="note">Waktu pemeriksaan: {_esc(entry["captured_at"])}</div>' if entry.get("captured_at") else ""
    return (
        '<div class="block">'
        f'<div class="exam-head"><strong>{_esc(entry.get("title", ""))}</strong> {status_chip(entry.get("status"))}</div>{captured}'
        f'{plain_block(entry.get("plain"))}{lab_rows_table(entry.get("lab_rows") or [])}'
        f'<div class="sub-label">Data pemeriksaan (untuk dokter)</div><ul>{lines}</ul>'
        f'<div class="note">{metrics}</div>{sheet}</div>'
    )


def render_exams(structured: List[Dict[str, Any]]) -> str:
    """Satu blok per pemeriksaan terstruktur (deteksi dini); kosong bila tidak ada."""
    body = "".join(_exam_block(e) for e in group_lab_entries(structured) if isinstance(e, dict))
    return body + _TONE_SCRIPT if 'data-tone="' in body else body

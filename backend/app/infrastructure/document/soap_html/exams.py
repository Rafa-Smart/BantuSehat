"""Hasil deteksi dini di HTML SOAP untuk dokter: ringkasan, nilai, dan lembar jawaban penuh per butir."""

import html
from typing import Any, Dict, List

from app.domain.services.soap_answer_sheet import is_image_cell, parse_tone_cell, sanitize_answer_sheet, tone_label

_CELL = "padding: 4px 8px; border: 1px solid #e2e8f0;"
_HEAD = "padding: 4px 8px; border: 1px solid #cbd5e1;"


def _esc(value: Any) -> str:
    return html.escape(str(value))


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
    body = "".join(_exam_block(e) for e in structured if isinstance(e, dict))
    return body + _TONE_SCRIPT if 'data-tone="' in body else body

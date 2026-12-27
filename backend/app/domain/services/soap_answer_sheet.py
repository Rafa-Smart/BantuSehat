"""Lembar jawaban deteksi dini: butir tes, jawaban pasien, dan hasilnya, supaya dokter tahu asal angka.

Kontrak (sama untuk web dan Flutter), disimpan di ``result["answer_sheet"]``::

    {"v": 1, "sections": [{"title": str, "columns": [str], "rows": [[str, ...]]}]}

Sel berupa teks pendek, atau gambar kecil berbentuk data URI (``data:image/png;base64,...`` atau
``image/jpeg``) agar dokter melihat apa yang ditampilkan ke pasien. Gambar punya anggaran sendiri dan
tidak pernah masuk ke teks (diganti ``[gambar]``). Isi yang tidak sesuai bentuk dibuang, bukan ditolak, agar satu
butir yang rusak tidak membuat seluruh hasil tes gagal disimpan.
"""

import re
from typing import Any, Dict, List, Optional, Tuple

REPLAY_TITLE = "Putar ulang tes"  # bagian untuk pemutar ulang di aplikasi; tidak ikut salinan teks
MAX_SECTIONS = 12
MAX_COLUMNS = 8
MAX_ROWS = 160
MAX_CELL = 80
MAX_TITLE = 100
MAX_TOTAL_CHARS = 20000
MAX_IMAGE_CHARS = 48000
MAX_IMAGE_TOTAL = 600000
IMAGE_PLACEHOLDER = "[gambar]"
_IMAGE = re.compile(r"^data:image/(png|jpeg);base64,[A-Za-z0-9+/]+=*$")


def is_image_cell(value: Any) -> bool:
    """True bila sel berisi gambar data URI yang sah dan tidak terlalu besar."""
    return isinstance(value, str) and len(value) <= MAX_IMAGE_CHARS and bool(_IMAGE.match(value))


def _cell(value: Any) -> str:
    if is_image_cell(value):
        return value
    if isinstance(value, str) and value.startswith("data:"):
        return ""
    return " ".join(str(value).split())[:MAX_CELL]


def _section(raw: Any) -> Dict[str, Any] | None:
    if not isinstance(raw, dict):
        return None
    columns = [_cell(c) for c in (raw.get("columns") or []) if str(c).strip()][:MAX_COLUMNS]
    title = " ".join(str(raw.get("title") or "").split())[:MAX_TITLE]
    if not columns or not title:
        return None
    rows: List[List[str]] = []
    for row in (raw.get("rows") or [])[:MAX_ROWS]:
        if isinstance(row, (list, tuple)) and row:
            padded = [_cell(row[i]) if i < len(row) else "" for i in range(len(columns))]
            rows.append(padded)
    return {"title": title, "columns": columns, "rows": rows} if rows else None


def sanitize_answer_sheet(raw: Any) -> List[Dict[str, Any]]:
    """Bentuk aman dari ``answer_sheet`` mentah; daftar kosong bila tidak ada atau tidak valid."""
    if not isinstance(raw, dict) or not isinstance(raw.get("sections"), list):
        return []
    sections = [s for s in (_section(x) for x in raw["sections"][:MAX_SECTIONS]) if s]
    sections = _within_image_budget(sections)
    return sections if _text_size(sections) <= MAX_TOTAL_CHARS else []


def _text_size(sections: List[Dict[str, Any]]) -> int:
    return sum(len(c) for s in sections for r in s["rows"] for c in r if not is_image_cell(c))


def _within_image_budget(sections: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    """Gambar melewati anggaran total dikosongkan; teks di sekitarnya tetap utuh."""
    used = 0
    for section in sections:
        for row in section["rows"]:
            for i, cell in enumerate(row):
                if is_image_cell(cell):
                    used += len(cell)
                    if used > MAX_IMAGE_TOTAL:
                        row[i] = ""
    return sections


_TONE = re.compile(r"^tone:(\d{2,5}):(right|left):(-?\d{1,3}(?:\.\d+)?)$")


def parse_tone_cell(value: Any) -> Optional[Tuple[int, str, float]]:
    """Sel nada ``tone:<Hz>:<right|left>:<dB relatif>`` menjadi (Hz, telinga, dB); None bila bukan sel nada."""
    match = _TONE.match(value) if isinstance(value, str) else None
    return (int(match.group(1)), match.group(2), float(match.group(3))) if match else None


def tone_label(tone: Tuple[int, str, float]) -> str:
    hz, ear, db = tone
    level = int(db) if db == int(db) else db
    return f"{hz} Hz · telinga {'kanan' if ear == 'right' else 'kiri'} · {level} dB relatif"


def cell_text(cell: str) -> str:
    """Teks polos satu sel: gambar jadi penanda, nada jadi keterangan terbaca."""
    if is_image_cell(cell):
        return IMAGE_PLACEHOLDER
    tone = parse_tone_cell(cell)
    return f"Nada {tone_label(tone)}" if tone else cell


def answer_sheet_lines(sections: List[Dict[str, Any]]) -> List[str]:
    """Teks polos per baris (untuk ekspor dan salin), mis. 'Gambar 3 | 74 | 71 | Salah'."""
    lines: List[str] = []
    for section in sections:
        if section["title"] == REPLAY_TITLE:
            continue
        lines.append(f"{section['title']}")
        lines.append(" | ".join(section["columns"]))
        lines.extend(" | ".join(cell_text(c) for c in row) for row in section["rows"])
    return lines

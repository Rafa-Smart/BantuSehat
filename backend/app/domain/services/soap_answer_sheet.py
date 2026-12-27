"""Lembar jawaban deteksi dini: butir tes, jawaban pasien, dan hasilnya, supaya dokter tahu asal angka.

Kontrak (sama untuk web dan Flutter), disimpan di ``result["answer_sheet"]``::

    {"v": 1, "sections": [{"title": str, "columns": [str], "rows": [[str, ...]]}]}

Semua sel berupa teks pendek. Isi yang tidak sesuai bentuk dibuang, bukan ditolak, agar satu
butir yang rusak tidak membuat seluruh hasil tes gagal disimpan.
"""

from typing import Any, Dict, List

MAX_SECTIONS = 12
MAX_COLUMNS = 8
MAX_ROWS = 160
MAX_CELL = 80
MAX_TITLE = 100
MAX_TOTAL_CHARS = 20000


def _cell(value: Any) -> str:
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
    return sections if len(str(sections)) <= MAX_TOTAL_CHARS else []


def answer_sheet_lines(sections: List[Dict[str, Any]]) -> List[str]:
    """Teks polos per baris (untuk ekspor dan salin), mis. 'Gambar 3 | 74 | 71 | Salah'."""
    lines: List[str] = []
    for section in sections:
        lines.append(f"{section['title']}")
        lines.append(" | ".join(section["columns"]))
        lines.extend(" | ".join(row) for row in section["rows"])
    return lines

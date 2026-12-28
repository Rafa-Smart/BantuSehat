"""Pembantu bersama renderer HTML SOAP: escape + teks terbaca (tanpa kode internal)."""

import html
from typing import Any, Dict, Iterable, List

from app.domain.services.readable_codes import humanize_codes

LEVEL_CHIP = {"normal": "chip-green", "tenang": "chip-green", "perhatian": "chip-yellow", "segera": "chip-red", "info": "chip-gray"}
LEVEL_LABEL = {
    "normal": "Normal", "tenang": "Tenang", "perhatian": "Perlu perhatian", "segera": "Segera ditangani", "info": "Informasi",
}


def esc(value: Any) -> str:
    """Escape HTML setelah kode internal (snake_case) diubah menjadi kata biasa."""
    return html.escape(humanize_codes(str(value if value is not None else "")))


def chip(level: str, label: str = "") -> str:
    return f'<span class="chip {LEVEL_CHIP.get(level, "chip-gray")}">{esc(label or LEVEL_LABEL.get(level, level))}</span>'


def bullet_list(items: Iterable[Any]) -> str:
    rows = "".join(f"<li>{esc(i)}</li>" for i in items if str(i).strip())
    return f"<ul>{rows}</ul>" if rows else ""


def fact_grid(rows: List[Dict[str, str]]) -> str:
    cells = "".join(
        f'<div class="fact"><span class="fact-label">{esc(r["label"])}</span><span class="fact-value">{esc(r["value"])}</span></div>'
        for r in rows
    )
    return f'<div class="fact-grid">{cells}</div>' if cells else ""

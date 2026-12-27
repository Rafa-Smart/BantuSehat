"""Ringkasan jelas hasil pemeriksaan di catatan SOAP: satu butir per pemeriksaan, yang paling penting di atas.

Dibangun saat respons disusun dari data pemeriksaan yang sudah tersimpan (tidak mengubah data tersimpan).
"""

from __future__ import annotations

from typing import Any, Dict, List

_RANK = {"segera": 0, "perhatian": 1, "info": 2, "normal": 3}
_WORD = {"high": "tinggi", "low": "rendah", "panic": "sangat jauh dari normal"}
MAX_ITEMS = 12


def _lab_text(rows: List[Dict[str, Any]]) -> str:
    outside = [r for r in rows if r.get("status") in _WORD]
    head = f"{len(rows)} pemeriksaan dibaca"
    if not outside:
        return head + "; semuanya dalam batas normal."
    names = ", ".join(
        f"{r['name']} {_WORD[r['status']]} ({' '.join(x for x in (str(r.get('value') or ''), str(r.get('unit') or '')) if x)})"
        for r in outside
    )
    return head + f"; {len(outside)} di luar batas normal: {names}. Sisanya normal."


def _plain_text(entry: Dict[str, Any]) -> str:
    plain = entry.get("plain")
    if not isinstance(plain, dict):
        return ""
    headline, summary = str(plain.get("headline") or "").strip(), str(plain.get("summary") or "").strip()
    return f"{headline.rstrip('.')}. {summary}".strip() if headline and summary else headline or summary


def build_overview(structured: List[Dict[str, Any]]) -> List[Dict[str, str]]:
    items: List[Dict[str, str]] = []
    for entry in structured:
        level = str(entry.get("status") or "info")
        if entry.get("lab_rows"):
            text = _lab_text(entry["lab_rows"])
            explained = _plain_text(entry)
            if explained and level != "normal":
                text += " " + str(entry.get("plain", {}).get("summary") or "")
        else:
            text = _plain_text(entry) or (str((entry.get("lines") or [""])[0]))
        if text.strip():
            items.append({"title": str(entry.get("title") or "Pemeriksaan"), "level": level, "text": " ".join(text.split())})
    items.sort(key=lambda i: _RANK.get(i["level"], 2))
    return items[:MAX_ITEMS]

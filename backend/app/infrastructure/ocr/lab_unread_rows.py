"""Baris hasil lab yang terbaca tetapi belum dapat dinilai otomatis (tanpa I/O)."""

import re
from typing import List

from app.domain.entities.lab_record import LabTestItem
from app.infrastructure.ocr.lab_text_parser import (
    _ONE_SIDED_PATTERN,
    _RANGE_PATTERN,
    merge_multiline_lab_rows,
)
from app.infrastructure.ocr.lab_value_units import extract_unit
from app.infrastructure.standards.loinc_kemenkes_dictionary import find_loinc_entry


_NON_RESULT_LINE = re.compile(
    r"(?i)\b(nama|umur|usia|tanggal|tgl|alamat|dokter|dpjp|no\.?\s*(?:rm|lab|reg)|telp|phone|dicetak|"
    r"printed|specimen|spesimen|jenis kelamin|sex|gender|halaman|page|catatan|keterangan|note)\b"
)
MAX_UNREAD_ROWS = 40


def find_unread_lab_rows(raw_text: str, items: List[LabTestItem]) -> List[str]:
    """Baris hasil (nama + angka + satuan/rujukan) yang terbaca tetapi belum bisa dinilai otomatis.

    Dipakai agar tidak ada baris dokumen yang diam-diam hilang: pasien melihatnya apa adanya dan
    dokter/AI dapat menjelaskannya, tanpa sistem mengarang status normal/tidak normal.
    """
    read_codes = {item.loinc_code for item in items}
    unread: List[str] = []
    for line in merge_multiline_lab_rows(raw_text.splitlines()):
        text = " ".join(line.replace("|", " ").split())
        if len(text) < 6 or text.startswith(("---", "#")) or _NON_RESULT_LINE.search(text):
            continue
        if not re.search(r"[A-Za-z]{3,}", text) or not re.search(r"\d", text):
            continue
        if not (extract_unit(text) or _RANGE_PATTERN.search(text) or _ONE_SIDED_PATTERN.search(text)):
            continue
        entry = find_loinc_entry(text)
        if entry and entry["loinc_code"] in read_codes:
            continue
        if text[:200] not in unread:
            unread.append(text[:200])
    return unread[:MAX_UNREAD_ROWS]

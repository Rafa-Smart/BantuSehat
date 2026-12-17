"""Parse lab-report text/Markdown rows into LOINC-standard LabTestItem entities.

Pure text processing: result values, units and printed reference intervals. No I/O.
"""

import re
from typing import List, Optional, Tuple

from app.domain.entities.lab_record import LabTestItem, LabValueStatus
from app.infrastructure.standards.loinc_kemenkes_dictionary import (
    evaluate_lab_value,
    find_loinc_entry,
)

_TEST_HEADER_TERMS = ("pemeriksaan", "parameter", "test")
_RESULT_HEADERS = {"hasil", "result", "value", "nilai"}
_SPECIMEN_ID_PATTERN = re.compile(
    r"\b(?:specimen[ \t]+id|(?:id|nomor|no\.?)[ \t]+spesimen)[ \t]*:[ \t]*([\w-]*\d[\w-]*)",
    re.IGNORECASE,
)


def parse_numeric_value(val_str: str) -> Optional[float]:
    """
    Membersihkan format angka Indonesia atau internasional:
    Contoh: '14,5' -> 14.5; '150.000' -> 150000.0; '9.2' -> 9.2
    """
    cleaned = val_str.strip().replace(" ", "")
    if "," in cleaned and "." in cleaned:
        decimal_mark = "," if cleaned.rfind(",") > cleaned.rfind(".") else "."
        grouping_mark = "." if decimal_mark == "," else ","
        cleaned = cleaned.replace(grouping_mark, "").replace(decimal_mark, ".")
    elif "," in cleaned or "." in cleaned:
        mark = "," if "," in cleaned else "."
        if re.fullmatch(rf"\d{{1,3}}(?:{re.escape(mark)}\d{{3}})+", cleaned):
            cleaned = cleaned.replace(mark, "")
        else:
            cleaned = cleaned.replace(mark, ".")
    try:
        value = float(cleaned)
        return value if value == value and abs(value) != float("inf") else None
    except ValueError:
        return None


def normalize_unit(unit: str) -> str:
    return re.sub(r"\s", "", unit.lower().replace("μ", "u").replace("µ", "u")).replace("microliter", "ul")


_PER_UL_UNITS = {
    "/ul", "ul-1", "cells/ul", "cell/ul", "10^3/ul", "10*3/ul", "10³/ul", "10e3/ul", "x10^3/ul",
    "x10³/ul", "10^3cells/ul", "10³cells/ul", "ribu/ul", "rb/ul", "k/ul", "thousand/ul",
}
_THOUSAND_PREFIXES = ("10^3", "10*3", "10³", "10e3", "x10^3", "x10³", "ribu", "rb/", "k/", "thousand")


def normalize_lab_unit(source_unit: str, entry: dict, value: float) -> Optional[float]:
    """Convert only recognized equivalent units; reject unsupported/missing units."""
    source = normalize_unit(source_unit).replace("×", "x")
    source = re.sub(r"/ull$", "/ul", source)
    source = {"x10e3/ul": "10e3/ul", "x10e6/ul": "10^6/ul"}.get(source, source)
    target = normalize_unit(entry["unit"]).replace("×", "x")
    if source == target:
        return value

    if entry["canonical_name"] == "Hemoglobin":
        if source in {"g/l", "gpl"} and target == "g/dl":
            return value / 10
        if source in {"mg/dl", "mgperdl"} and target == "g/dl":
            return value / 1000

    if entry["unit"] == "/uL" and source in _PER_UL_UNITS:
        if source.startswith(_THOUSAND_PREFIXES):
            return value * 1000
        return value

    if entry["unit"] == "10^6/uL" and source in {"10^6/ul", "x10^6/ul", "10⁶/ul", "million/ul"}:
        return value
    if entry["unit"] == "10^6/uL" and source == "1076/ul":
        # Common OCR rendering of the superscript caret in "10^6/uL".
        return value
    return None


def extract_unit(text: str) -> Optional[str]:
    match = re.search(
        r"(?i)(?:g\s*/\s*d[lL]|g\s*/\s*[lL]|mg\s*/\s*d[lL]|"
        r"(?:x\s*)?(?:10\s*(?:\^\s*3|\^\s*6|³|⁶|e[36])|10\s*\*\s*3)\s*(?:cells?\s*)?\s*/\s*[uµμ]?[lL]|"
        r"(?:ribu|rb|k|thousand)\s*/\s*[uµμ]?[lL]+|"
        r"10\s*\^\s*6\s*/\s*[uµμ]?[lL]|1076\s*/\s*[uµμ]?[lL]|million\s*/\s*[uµμ]?[lL]|"
        r"cells?\s*/\s*[uµμ]?[lL]+|/[uµμ]?[lL]|%|mg\s*/\s*[dD][lL]|"
        r"(?:IU|mIU|U)\s*/\s*[lL]|[uµμ]?kat\s*/\s*[lL]|fL|pg)",
        text,
    )
    return match.group(0).strip() if match else None


def lab_signal_score(text: str) -> int:
    """Score OCR candidates by complete-looking lab rows, not raw text length."""
    score = 0
    for line in text.splitlines():
        if find_loinc_entry(line) and re.search(r"\d", line) and extract_unit(line):
            score += 1
    return score


def _text_after_alias(text: str, entry: dict) -> Optional[str]:
    """Text following the longest matching alias of ``entry`` (None if no alias occurs)."""
    for alias in sorted(entry["aliases"], key=len, reverse=True):
        match = re.search(r"(?<!\w)" + re.escape(alias) + r"(?!\w)", text, re.IGNORECASE)
        if match:
            return text[match.end():]
    return None


def _strip_loinc_codes(text: str) -> str:
    return re.sub(r"(?i)\bLOINC\s*:?\s*\d{3,5}-\d\b", " ", text)


def _single_numeric_token(result_text: str, explicit_unit: str) -> Optional[str]:
    """The one measured number before the unit, ignoring interval endpoints; None otherwise."""
    unit_match = re.search(re.escape(explicit_unit), result_text, flags=re.IGNORECASE)
    # A report row normally places the measured result before its unit and
    # the reference interval after it. Restricting the result side prevents
    # OCR that drops a range dash ("3.5 7.2") from creating three results.
    numeric_text = result_text[:unit_match.start()] if unit_match else result_text
    # Exclude interval endpoints (13 - 17) while retaining a preceding result (7 g/dL).
    without_ranges = re.sub(
        _RANGE_PATTERN,
        " ", numeric_text,
    )
    numeric_tokens = re.findall(r"(?<![\w.])[+-]?\d+(?:[.,]\d+)*(?![\w.])", without_ranges)
    return numeric_tokens[0] if len(numeric_tokens) == 1 else None


def extract_result(text: str, entry: dict, table_unit: Optional[str] = None) -> Optional[Tuple[float, str]]:
    # LOINC codes and reference intervals are metadata, never measured results.
    cleaned = _strip_loinc_codes(text)
    cleaned = re.sub(r"(?<!\w)\d{3,5}-\d(?!\w)", " ", cleaned)
    ref = re.search(r"(?i)(?:nilai\s+rujukan|reference|normal|ref(?:erence)?\.?\s*range|rujukan)\s*[:=]?", cleaned)
    if ref:
        cleaned = cleaned[:ref.start()]

    result_text = _text_after_alias(cleaned, entry)
    if result_text is None:
        return None

    explicit_unit = extract_unit(result_text) or table_unit
    if not explicit_unit:
        return None
    numeric_token = _single_numeric_token(result_text, explicit_unit)
    if numeric_token is None:
        return None
    # A single separator followed by exactly three digits is ambiguous
    # across Indonesian decimal-comma and international grouping formats,
    # EXCEPT for integer cell counts in /uL (e.g. Leukosit 3.100 /uL).
    is_direct_per_ul = entry["unit"] == "/uL" and normalize_unit(explicit_unit) in {"/ul", "ul-1", "cells/ul", "cell/ul"}
    if re.fullmatch(r"[+-]?\d{1,3}[,.]\d{3}", numeric_token) and not is_direct_per_ul:
        raise ValueError(
            f"Format angka untuk {entry['canonical_name']} ambigu. "
            "Unggah ulang laporan dengan angka tanpa pemisah ribuan "
            "atau gunakan format desimal yang terbaca jelas."
        )
    value = parse_numeric_value(numeric_token)
    if value is None:
        return None
    normalized = normalize_lab_unit(explicit_unit, entry, value)
    return (normalized, entry["unit"]) if normalized is not None else None


_RANGE_PATTERN = re.compile(
    r"(?<![\w.])([+-]?\d+(?:[.,]\d+)?)\s*(?:-|–|—|\bto\b|\bs/d\b)\s*"
    r"([+-]?\d+(?:[.,]\d+)?)(?![\w.])",
    re.IGNORECASE,
)


def _reference_range_candidates(result_text: str) -> List["re.Match[str]"]:
    candidates: List["re.Match[str]"] = []
    # Prefer a parenthesized range so a date or a second measured value is never
    # mistaken for the lab's reference interval.
    for group in re.findall(r"[\[(]([^\])]+)[\])]", result_text):
        match = _RANGE_PATTERN.search(group)
        if match:
            candidates.append(match)
    if not candidates:
        marker = re.search(
            r"(?i)(?:nilai\s+rujukan|reference(?:\s+range)?|normal(?:\s+range)?|"
            r"rujukan|rentang(?:\s+normal)?)\s*[:=]?",
            result_text,
        )
        if marker:
            match = _RANGE_PATTERN.search(result_text[marker.end():])
            if match:
                candidates.append(match)
    if not candidates:
        # Printed reports may use either `result unit range` or `result range unit`.
        # The numeric result must precede the range, and the row must contain one range.
        candidates = [match for match in _RANGE_PATTERN.finditer(result_text)
                      if re.search(r"\d", result_text[:match.start()])]
    return candidates


def extract_reference_interval(
    text: str,
    entry: dict,
    table_unit: Optional[str] = None,
) -> Optional[Tuple[float, float]]:
    """Use a clearly printed lab-specific interval when both bounds normalize safely."""
    result_text = _text_after_alias(_strip_loinc_codes(text), entry)
    if result_text is None:
        return None

    candidates = _reference_range_candidates(result_text)
    if len(candidates) != 1:
        return None

    explicit_unit = extract_unit(result_text) or table_unit
    if not explicit_unit:
        return None
    lower = parse_numeric_value(candidates[0].group(1))
    upper = parse_numeric_value(candidates[0].group(2))
    if lower is None or upper is None or lower >= upper:
        return None
    normalized_lower = normalize_lab_unit(explicit_unit, entry, lower)
    normalized_upper = normalize_lab_unit(explicit_unit, entry, upper)
    if normalized_lower is None or normalized_upper is None or normalized_lower >= normalized_upper:
        return None
    return normalized_lower, normalized_upper


def merge_multiline_lab_rows(lines: List[str]) -> List[str]:
    """Merge split OCR rows where a test name is on line N and its value+unit are on line N+1."""
    merged: List[str] = []
    idx = 0
    while idx < len(lines):
        current = lines[idx].strip()
        if not current:
            idx += 1
            continue
        entry = find_loinc_entry(current)
        has_number = bool(re.search(r"\d", current))
        if entry and not has_number and idx + 1 < len(lines):
            nxt = lines[idx + 1].strip()
            if nxt and not find_loinc_entry(nxt) and re.search(r"\d", nxt):
                merged.append(f"{current}: {nxt}")
                idx += 2
                continue
        merged.append(current)
        idx += 1
    return merged


def is_reference_header(header: str) -> bool:
    normalized = re.sub(r"\s+", " ", header.strip().rstrip(":"))
    return bool(re.fullmatch(
        r"(?:ref(?:erence)?(?:\.?\s*(?:range|interval))?|normal(?:\s+range)?|"
        r"nilai\s+(?:rujukan|normal)|rentang(?:\s+(?:rujukan|normal))?)",
        normalized,
        re.IGNORECASE,
    ))


def _is_table_header_row(columns: List[str]) -> bool:
    return (
        len(columns) > 1
        and any(word in " ".join(columns) for word in _TEST_HEADER_TERMS)
        and any(header.strip() in _RESULT_HEADERS for header in columns)
    )


def _map_table_row(line_str: str, table_headers: List[str]) -> Tuple[str, Optional[str]]:
    """Rebuild a Markdown table row as 'test: result unit (reference)'; returns (line, unit)."""
    values = [column.strip() for column in line_str.strip("|").split("|")]
    test_indices = [
        i for i, header in enumerate(table_headers)
        if any(term in header for term in _TEST_HEADER_TERMS)
    ]
    result_indices = [i for i, header in enumerate(table_headers) if header in _RESULT_HEADERS]
    unit_indices = [
        i for i, header in enumerate(table_headers)
        if "satuan" in header or header == "unit"
    ]
    reference_indices = [i for i, header in enumerate(table_headers) if is_reference_header(header)]
    if (len(values) != len(table_headers) or len(test_indices) != 1
            or len(result_indices) != 1 or len(unit_indices) > 1
            or len(reference_indices) > 1):
        raise ValueError(
            "Kolom tabel hasil lab tidak dapat dipetakan dengan aman. "
            "Pastikan nama pemeriksaan, hasil, dan satuan berada pada kolom terpisah."
        )
    test_index, result_index = test_indices[0], result_indices[0]
    table_unit = values[unit_indices[0]] if unit_indices else None
    table_reference = values[reference_indices[0]] if reference_indices else None
    mapped = f"{values[test_index]}: {values[result_index]} {table_unit or ''}"
    if table_reference:
        mapped += f" ({table_reference})"
    return mapped, table_unit


def _build_lab_item(
    entry: dict,
    line_str: str,
    table_unit: Optional[str],
    gender: str,
    patient_age_years: Optional[int],
    report_has_reference_column: bool,
) -> Optional[LabTestItem]:
    """Extract and clinically evaluate one row; None when no safe result can be read."""
    extracted = extract_result(line_str, entry, table_unit)
    if extracted is None:
        return None
    extracted_val, unit = extracted

    # Evaluasi status klinis secara deterministik berbasis standar Kemenkes
    reference_interval = extract_reference_interval(line_str, entry, table_unit)
    if reference_interval is None and (report_has_reference_column or entry.get("requires_printed_interval")):
        return None
    if patient_age_years is not None and patient_age_years < 18 and reference_interval is None:
        raise ValueError(
            "Rentang rujukan khusus usia anak tidak terbaca pada laporan. "
            "Unggah hasil lab yang mencantumkan nilai rujukan agar tidak memakai batas dewasa."
        )
    status, is_panic, ref_min, ref_max = evaluate_lab_value(
        entry,
        extracted_val,
        gender,
        reference_range=reference_interval,
        patient_age_years=patient_age_years,
    )
    result_text = _text_after_alias(line_str, entry) or ""
    if re.match(r"\s*[:=]?\s*[+-]?\d+(?:[.,]\d+)*\s+(?:critical|kritis)\b", result_text, re.I):
        status, is_panic = LabValueStatus.PANIC, True
    return LabTestItem(
        test_name=entry["canonical_name"],
        loinc_code=entry["loinc_code"],
        extracted_value=extracted_val,
        unit=unit,
        ref_min=ref_min,
        ref_max=ref_max,
        status=status,
        is_panic=is_panic,
        original_line=line_str,
        description=entry.get("description"),
        reference_source="report" if reference_interval else "standard",
    )


def parse_lab_text(
    raw_text: str,
    gender: str,
    patient_age_years: Optional[int] = None,
) -> List[LabTestItem]:
    """
    Melakukan parsing baris teks atau tabel Markdown hasil OCR / ekstraksi MarkItDown.
    Mencocokkan nama pemeriksaan dengan kamus LOINC Kemenkes dan mengevaluasi status klinis.
    """
    if gender not in {"male", "female"}:
        raise ValueError("Jenis acuan laboratorium harus dipilih sebagai male atau female.")
    specimen_ids = {specimen_id.upper() for specimen_id in _SPECIMEN_ID_PATTERN.findall(raw_text)}
    if len(specimen_ids) > 1:
        raise ValueError("PDF memuat beberapa spesimen. Unggah satu laporan untuk satu spesimen.")
    detected_items: List[LabTestItem] = []
    found_loinc_codes: dict[str, LabTestItem] = {}
    table_headers: Optional[List[str]] = None
    report_has_reference_column = bool(re.search(
        r"(?im)^\s*(?:test|tests|pemeriksaan)\b[^\n]*(?:reference\s+(?:range|interval)|nilai\s+rujukan)",
        raw_text,
    ))

    for line in merge_multiline_lab_rows(raw_text.splitlines()):
        line_str = line.strip()
        if not line_str or line_str.startswith("---") or line_str.startswith("#"):
            continue

        columns = [column.strip().lower() for column in line_str.strip("|").split("|")]
        if _is_table_header_row(columns):
            table_headers = columns
            continue

        # Cek apakah baris mengandung nama tes di kamus LOINC
        table_unit = None
        if table_headers and "|" in line_str:
            if not find_loinc_entry(line_str):
                continue
            line_str, table_unit = _map_table_row(line_str, table_headers)

        entry = find_loinc_entry(line_str)
        if not entry:
            continue
        item = _build_lab_item(
            entry, line_str, table_unit, gender, patient_age_years, report_has_reference_column
        )
        if item is not None:
            previous = found_loinc_codes.get(item.loinc_code)
            if previous is not None:
                if (previous.extracted_value, previous.unit, previous.ref_min, previous.ref_max, previous.status) != (
                    item.extracted_value, item.unit, item.ref_min, item.ref_max, item.status
                ):
                    raise ValueError(
                        "Ada hasil berbeda untuk pemeriksaan yang sama. "
                        "Unggah satu laporan untuk satu spesimen dan waktu pemeriksaan."
                    )
                continue
            detected_items.append(item)
            found_loinc_codes[item.loinc_code] = item

    return detected_items

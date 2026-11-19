"""Compare HEALTY's hand-reviewed lab mappings with an official LOINC release."""

import csv
import hashlib
import json
from pathlib import Path
from typing import Any


REQUIRED_COLUMNS = {"LOINC_NUM", "LONG_COMMON_NAME", "STATUS"}
OPTIONAL_COLUMNS = ("CLASS", "COMPONENT", "PROPERTY", "TIME_ASPCT", "SYSTEM", "SCALE_TYP", "METHOD_TYP")


def audit_loinc_release(source: Path, release_version: str, mappings: list[dict[str, Any]]) -> dict[str, Any]:
    if not release_version.strip():
        raise ValueError("Nomor versi rilis LOINC wajib diisi.")
    source = Path(source)
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    with source.open("r", encoding="utf-8-sig", newline="") as handle:
        reader = csv.DictReader(handle)
        columns = set(reader.fieldnames or [])
        missing_columns = REQUIRED_COLUMNS - columns
        if missing_columns:
            raise ValueError(f"CSV bukan LoincTable.csv yang dikenali; kolom hilang: {sorted(missing_columns)}")
        index: dict[str, dict[str, str]] = {}
        for row in reader:
            code = (row.get("LOINC_NUM") or "").strip()
            if not code:
                continue
            if code in index:
                raise ValueError(f"Kode LOINC duplikat pada rilis: {code}")
            index[code] = row

    items = []
    seen_codes: set[str] = set()
    for mapping in mappings:
        code = str(mapping.get("loinc_code", "")).strip()
        if not code or code in seen_codes:
            raise ValueError(f"Kode LOINC mapping kosong atau duplikat: {code!r}")
        seen_codes.add(code)
        official = index.get(code)
        status = (official or {}).get("STATUS", "missing").strip().upper()
        items.append({
            "loinc_code": code,
            "healty_name": str(mapping.get("canonical_name", "")),
            "official_long_common_name": (official or {}).get("LONG_COMMON_NAME", "").strip(),
            "official_status": status,
            "official_fields": {
                key.lower(): (official or {}).get(key, "").strip()
                for key in OPTIONAL_COLUMNS if key in columns
            },
            "clinical_mapping_review_required": True,
            "review_note": (
                "Bandingkan makna komponen, spesimen, waktu, skala, dan metode. Data LOINC tidak "
                "mengonfirmasi alias lokal, satuan, rentang rujukan, atau nilai panic HEALTY."
            ),
        })
    items.sort(key=lambda item: item["loinc_code"])
    return {
        "artifact_type": "loinc_release_mapping_audit",
        "release_version": release_version.strip(),
        "source_file": source.name,
        "source_sha256": digest,
        "source_license": "LOINC license; follow the terms for this release and any included third-party material.",
        "entries": items,
        "summary": {
            "mapping_count": len(items),
            "active_code_count": sum(item["official_status"] == "ACTIVE" for item in items),
            "non_active_or_missing_count": sum(item["official_status"] != "ACTIVE" for item in items),
            "clinical_values_changed": False,
        },
    }


def write_audit(output_path: Path, report: dict[str, Any]) -> None:
    output_path = Path(output_path)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    output_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

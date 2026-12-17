"""Read explicitly reported CBC differential percentages without assigning status."""

import re

from app.domain.entities.lab_record import LabReportedPercentage

_CELL_NAMES = {
    "neutrophils": "Neutrofil",
    "neutrofil": "Neutrofil",
    "lymphocytes": "Limfosit",
    "limfosit": "Limfosit",
    "monocytes": "Monosit",
    "monosit": "Monosit",
    "eosinophils": "Eosinofil",
    "eosinofil": "Eosinofil",
    "basophils": "Basofil",
    "basofil": "Basofil",
}
_ROW = re.compile(
    rf"({'|'.join(_CELL_NAMES)})\s*:?\s+(\d{{1,3}}(?:[.,]\d{{1,2}})?)\s*%",
    re.IGNORECASE,
)


def parse_reported_percentages(raw_text: str) -> list[LabReportedPercentage]:
    values: dict[str, set[float]] = {}
    for line in raw_text.splitlines():
        row = _ROW.fullmatch(" ".join(line.replace("|", " ").split()))
        if not row:
            continue
        name = _CELL_NAMES[row[1].lower()]
        values.setdefault(name, set()).add(float(row[2].replace(",", ".")))

    results = []
    for name, reported_values in values.items():
        if len(reported_values) == 1:
            value = next(iter(reported_values))
            if value <= 100:
                results.append(LabReportedPercentage(test_name=name, value=value))
    return results

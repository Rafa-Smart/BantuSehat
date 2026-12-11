"""SOAP preview step 3: LOINC lab findings for the Objective section."""

import math
from typing import Any, Dict, List, Tuple

from app.application.dtos.soap_dtos import GenerateSoapInput
from app.application.use_cases.soap_preview.record_scope import fetch_scoped_records
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.lab_record import LabValueStatus
from app.domain.repositories.base_soap_repository import BaseSoapRepository


def _valid_number(candidate: Any) -> bool:
    return (
        isinstance(candidate, (int, float))
        and not isinstance(candidate, bool)
        and math.isfinite(candidate)
    )


def validate_lab_value_and_range(
    value: Any, unit: Any, test_name: Any, loinc_code: Any, ref_min: Any, ref_max: Any
) -> None:
    if (
        not isinstance(test_name, str) or not test_name.strip()
        or not isinstance(unit, str) or not unit.strip()
        or (loinc_code is not None and not isinstance(loinc_code, str))
        or not _valid_number(value)
    ):
        raise ThirdPartyServiceError("Data LabScan tersimpan tidak lengkap.")
    if (ref_min is None) != (ref_max is None):
        raise ThirdPartyServiceError("Rentang rujukan LabScan tersimpan tidak lengkap.")
    if ref_min is not None and (
        not _valid_number(ref_min) or not _valid_number(ref_max) or ref_min > ref_max
    ):
        raise ThirdPartyServiceError("Rentang rujukan LabScan tersimpan tidak valid.")


def lab_finding(lr: Dict[str, Any]) -> Dict[str, Any]:
    value, unit = lr.get("extracted_value"), lr.get("unit")
    test_name, loinc_code = lr.get("test_name"), lr.get("loinc_code")
    try:
        status = LabValueStatus(lr.get("status"))
    except (ValueError, TypeError):
        raise ThirdPartyServiceError("Status hasil LabScan tersimpan tidak valid.") from None
    validate_lab_value_and_range(
        value, unit, test_name, loinc_code, lr.get("ref_min"), lr.get("ref_max")
    )
    return {
        "test_name": test_name.strip(),
        "loinc_code": loinc_code.strip() if isinstance(loinc_code, str) and loinc_code.strip() else "Belum tersedia",
        "value": value,
        "unit": unit.strip(),
        "status": status.value,
        "ref_range": (
            f"{lr['ref_min']} - {lr['ref_max']} {lr.get('unit', '')}"
            if lr.get("ref_min") is not None and lr.get("ref_max") is not None
            else "Belum tersedia"
        ),
    }


async def collect_lab_findings(
    soap_repo: BaseSoapRepository, inp: GenerateSoapInput
) -> Tuple[Any, List[Dict[str, Any]]]:
    """Return the validated lab records and their rendered findings."""
    lab_records = await fetch_scoped_records(
        soap_repo.get_patient_lab_records, inp, inp.lab_record_ids
    )
    lab_findings: List[Dict[str, Any]] = []
    for lr in lab_records:
        lab_findings.append(lab_finding(lr))
    return lab_records, lab_findings

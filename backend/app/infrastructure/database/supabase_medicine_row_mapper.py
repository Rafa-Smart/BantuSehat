"""Fail-closed mapping of a PostgREST `medicines` row into a verified Medicine entity."""

from datetime import date, datetime, timedelta, timezone
from typing import Optional
from urllib.parse import ParseResult, urlparse

from app.domain.entities.medicine import DrugClass, Medicine

BPOM_HOST = "cekbpom.pom.go.id"
OFFICIAL_CLINICAL_DOMAINS = ("kemkes.go.id", "pionas.pom.go.id")
MAX_VERIFICATION_AGE = timedelta(days=90)
PRODUCT_REGISTRATION_WARNING = (
    "Informasi ini merujuk pada registrasi produk; tanyakan penggunaan kepada apoteker/dokter."
)


def _parse_drug_class(raw_class: object) -> Optional[DrugClass]:
    try:
        return DrugClass(raw_class)
    except (ValueError, TypeError):
        return None


def _parse_expiry(raw: object) -> Optional[date]:
    try:
        return date.fromisoformat(str(raw)[:10])
    except (TypeError, ValueError):
        return None


def _parse_verified_at(raw: object) -> Optional[tuple]:
    """Return (verified_at, age) with a timezone-aware timestamp, or None when unparseable."""
    try:
        verified_at = datetime.fromisoformat(str(raw).replace("Z", "+00:00"))
        if verified_at.tzinfo is None:
            verified_at = verified_at.replace(tzinfo=timezone.utc)
        age = datetime.now(timezone.utc) - verified_at.astimezone(timezone.utc)
    except (TypeError, ValueError):
        return None
    return verified_at, age


def _parse_urls(source_url: str, clinical_source_url: str) -> Optional[tuple]:
    """Return (source, source_host, source_port, clinical, clinical_host, clinical_port)."""
    try:
        parsed_source = urlparse(source_url)
        parsed_clinical = urlparse(clinical_source_url)
        source_port = parsed_source.port
        clinical_port = parsed_clinical.port
        source_host = parsed_source.hostname
        clinical_host = (parsed_clinical.hostname or "").lower()
    except ValueError:
        return None
    return parsed_source, source_host, source_port, parsed_clinical, clinical_host, clinical_port


def _has_clean_https_path(parsed: ParseResult, port: Optional[int]) -> bool:
    return (parsed.scheme == "https" and parsed.username is None and parsed.password is None
            and port in (None, 443) and bool(parsed.path.strip("/")))


def _is_official_clinical_host(host: str) -> bool:
    return any(host == domain or host.endswith("." + domain) for domain in OFFICIAL_CLINICAL_DOMAINS)


def _sources_are_official(urls: tuple) -> bool:
    parsed_source, source_host, source_port, parsed_clinical, clinical_host, clinical_port = urls
    return (source_host == BPOM_HOST and _has_clean_https_path(parsed_source, source_port)
            and _is_official_clinical_host(clinical_host)
            and _has_clean_https_path(parsed_clinical, clinical_port))


def _valid_brand_names(brand_names: object) -> bool:
    return isinstance(brand_names, list) and all(
        isinstance(brand, str) and brand.strip() for brand in brand_names
    )


def _valid_medicine_id(medicine_id: object) -> bool:
    return not isinstance(medicine_id, bool) and isinstance(medicine_id, int) and medicine_id > 0


def map_medicine_row(row: object) -> Optional[Medicine]:
    if not isinstance(row, dict):
        return None
    drug_class = _parse_drug_class(row.get("drug_class"))
    prescription = row.get("is_prescription_required")
    if drug_class is None or not isinstance(prescription, bool):
        return None
    registration_number = str(row.get("bpom_registration_number") or "").strip()
    registration_expires = _parse_expiry(row.get("registration_expires_at"))
    if registration_expires is None:
        return None
    source_url = str(row.get("source_url") or "").strip()
    urls = _parse_urls(source_url, str(row.get("clinical_source_url") or "").strip())
    if urls is None:
        return None
    verification = _parse_verified_at(row.get("verified_at"))
    if verification is None:
        return None
    verified_at, age = verification
    brand_names = row.get("brand_names", [])
    medicine_id = row.get("id")
    if (row.get("is_verified") is not True or not registration_number
            or not _sources_are_official(urls)
            or age < timedelta(0) or age > MAX_VERIFICATION_AGE
            or registration_expires <= datetime.now(timezone.utc).date()
            or (drug_class == DrugClass.KERAS and not prescription)
            or not _valid_medicine_id(medicine_id)
            or not _valid_brand_names(brand_names)):
        return None
    generic_name = str(row.get("generic_name") or "").strip()
    if not generic_name:
        return None

    return Medicine(
        id=medicine_id,
        generic_name=generic_name,
        brand_names=[brand.strip() for brand in brand_names],
        drug_class=drug_class,
        # BPOM product registration is not a clinical dosing source.
        indication="",
        standard_dosage="",
        contraindications=None,
        warnings=PRODUCT_REGISTRATION_WARNING,
        online_search_query=row.get("online_search_query"),
        is_prescription_required=prescription,
        bpom_registration_number=registration_number,
        source_url=source_url,
        verified_at=verified_at.isoformat(),
        registration_expires_at=registration_expires.isoformat(),
    )

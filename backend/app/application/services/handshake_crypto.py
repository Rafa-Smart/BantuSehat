import hashlib
import hmac
import json
import math
import re
import secrets
from typing import Any, Dict


def generate_numeric_pin(length: int = 4) -> str:
    """Generate cryptographically secure N-digit numeric PIN (default 4 digits: 0000-9999)."""
    max_val = 10**length
    num = secrets.randbelow(max_val)
    return f"{num:0{length}d}"


def generate_salt() -> str:
    """Generate 32-character hex salt."""
    return secrets.token_hex(16)


def hash_pin(pin: str, salt: str) -> str:
    """Hash a low-entropy PIN with a deliberately expensive KDF."""
    derived = hashlib.scrypt(
        pin.encode("utf-8"), salt=bytes.fromhex(salt), n=2**14, r=8, p=1, dklen=32
    )
    return f"scrypt${derived.hex()}"


def verify_pin(pin: str, salt: str, expected_hash: str) -> bool:
    """Verify current scrypt hashes and allow short-lived legacy SHA-256 rows."""
    if expected_hash.startswith("scrypt$"):
        computed = hash_pin(pin, salt)
        return hmac.compare_digest(computed, expected_hash)
    # Existing sessions expire after ten minutes; retain compatibility only while
    # those records are still live, then all newly created sessions use scrypt.
    legacy = hashlib.sha256(f"{salt}:{pin}".encode("utf-8")).hexdigest()
    return hmac.compare_digest(legacy, expected_hash)


def generate_session_token(session_id: str, secret: str) -> str:
    """Generate a per-session capability token using its unique random salt."""
    mac = hmac.new(secret.encode("utf-8"), session_id.encode("utf-8"), hashlib.sha256)
    return f"{session_id}.{mac.hexdigest()}"


def verify_session_token(token: str, session_id: str, secret: str) -> bool:
    """Verify ephemeral doctor session token."""
    parts = token.split(".")
    if len(parts) != 2:
        return False
    tok_session_id, tok_sig = parts
    if tok_session_id != session_id:
        return False
    expected_mac = hmac.new(
        secret.encode("utf-8"), session_id.encode("utf-8"), hashlib.sha256
    ).hexdigest()
    return hmac.compare_digest(tok_sig, expected_mac)


_SHAREABLE_FIELDS = {
    "patient_name", "patient_initials", "patient_age", "age", "age_years",
    "patient_gender", "gender", "subjective", "chief_complaint", "duration_days",
    "objective", "vitals", "lab_results", "labResults", "skin_findings",
    "wound_findings", "assessment", "clinical_impression", "icd10_suggestions",
    "plan", "plan_recommendations", "summary", "screening_result", "screeningResult",
    "allergies", "note",
}
_PRIVATE_FIELD_NAMES = {
    "nik", "ktp", "phone", "phone_number", "address", "home_address", "email",
    "token", "patient_auth_token", "access_token", "refresh_token", "password",
    "patient_id", "user_id", "masked_nik", "birth_date", "date_of_birth",
}
_PRIVATE_FIELD_NAMES_NORMALIZED = {
    name.replace("_", "").replace("-", "") for name in _PRIVATE_FIELD_NAMES
} | {
    "phone", "phonenumber", "mobile", "mobilenumber", "dob", "birthdate",
    "dateofbirth", "patientname", "fullname", "passportnumber",
}


def _sanitize_clinical_value(value: Any, *, depth: int = 0) -> Any:
    """Bound nested clinical data and remove identifier-shaped keys at every depth."""
    if depth > 5:
        return None
    if isinstance(value, str):
        return value[:4000]
    if isinstance(value, float) and not math.isfinite(value):
        return None
    if isinstance(value, (int, float, bool)) or value is None:
        return value
    if isinstance(value, list):
        return [_sanitize_clinical_value(item, depth=depth + 1) for item in value[:100]]
    if isinstance(value, dict):
        result: Dict[str, Any] = {}
        for key, item in list(value.items())[:100]:
            if (
                not isinstance(key, str)
                or key.lower() in _PRIVATE_FIELD_NAMES
                or key.lower().replace("_", "").replace("-", "")
                in _PRIVATE_FIELD_NAMES_NORMALIZED
            ):
                continue
            result[key[:80]] = _sanitize_clinical_value(item, depth=depth + 1)
        return result
    return None


def sanitize_soap_for_handshake(soap_data: Dict[str, Any]) -> Dict[str, Any]:
    """Share only recognized SOAP fields and strip identifier keys recursively."""
    clean_bundle = {
        key: _sanitize_clinical_value(value)
        for key, value in soap_data.items()
        if key in _SHAREABLE_FIELDS
    }

    patient_name = clean_bundle.pop("patient_name", None)
    if isinstance(patient_name, str):
        clean_bundle["patient_initials"] = _to_initials(patient_name)
    if "patient_initials" in clean_bundle:
        clean_bundle["patient_initials"] = _to_initials(
            str(clean_bundle["patient_initials"])
        )

    for key in ("age", "age_years"):
        if key in clean_bundle and "patient_age" not in clean_bundle:
            clean_bundle["patient_age"] = clean_bundle.pop(key)
    if len(json.dumps(clean_bundle, ensure_ascii=False).encode("utf-8")) > 64 * 1024:
        raise ValueError("Ringkasan terlalu besar untuk dibagikan dengan aman.")
    return clean_bundle


def _to_initials(value: str) -> str:
    parts = re.findall(r"[^\W\d_]+", value, flags=re.UNICODE)
    if not parts:
        return "Pasien"
    if len(parts) == 1 and parts[0].lower() == "pasien":
        return "Pasien"
    return " ".join(f"{part[0].upper()}." for part in parts[:2])

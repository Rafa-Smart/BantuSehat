import hashlib
import hmac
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
    """Hash PIN using salted SHA-256."""
    return hashlib.sha256(f"{salt}:{pin}".encode("utf-8")).hexdigest()


def verify_pin(pin: str, salt: str, expected_hash: str) -> bool:
    """Constant-time comparison of hashed PIN."""
    computed = hash_pin(pin, salt)
    return hmac.compare_digest(computed, expected_hash)


def generate_session_token(session_id: str, secret: str) -> str:
    """Generate ephemeral HMAC-SHA256 session token for doctor claims."""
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


def sanitize_soap_for_handshake(soap_data: Dict[str, Any]) -> Dict[str, Any]:
    """Sanitize patient data bundle complying with UU PDP No. 27/2022.

    Excludes full home addresses, NIK, contact numbers, and raw identity tokens.
    Retains only initials/anonymous patient reference, age, gender, and clinical SOAP details.
    """
    clean_bundle = dict(soap_data)
    # Strip sensitive identifiers if present
    clean_bundle.pop("nik", None)
    clean_bundle.pop("ktp", None)
    clean_bundle.pop("phone", None)
    clean_bundle.pop("phone_number", None)
    clean_bundle.pop("address", None)
    clean_bundle.pop("home_address", None)
    clean_bundle.pop("email", None)
    clean_bundle.pop("token", None)
    clean_bundle.pop("patient_auth_token", None)

    # Sanitize patient profile name to initials if present
    if "patient_name" in clean_bundle and isinstance(clean_bundle["patient_name"], str):
        parts = clean_bundle["patient_name"].strip().split()
        if len(parts) > 1:
            initials = f"{parts[0][0]}. {parts[1][0]}."
        elif parts and parts[0]:
            initials = f"{parts[0][0]}."
        else:
            initials = "Pasien"
        clean_bundle["patient_initials"] = initials
        clean_bundle.pop("patient_name", None)

    return clean_bundle

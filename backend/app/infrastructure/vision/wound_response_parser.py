"""Fail-closed validation of the wound JSON returned by the Gemini and Groq gateways.

Both providers share this validation verbatim; only the "incomplete response" message and the
transport-level JSON extraction differ and stay in each gateway.
"""

from typing import Any, Dict, Tuple

from app.domain.services.wound_taxonomy import WOUND_TAXONOMY

REQUIRED_WOUND_FIELDS = {
    "wound_type_key", "infection_signs", "tetanus_risk", "clinical_description",
}


def validate_wound_vision_parsed(parsed: Dict[str, Any]) -> Tuple[str, bool, bool]:
    """Validate a complete wound response and reject conflicting infection fields."""
    key = parsed["wound_type_key"]
    if not isinstance(key, str) or key not in WOUND_TAXONOMY:
        raise ValueError("Kode tipe luka tidak dikenal.")

    infection = parsed["infection_signs"]
    tetanus = parsed["tetanus_risk"]
    if type(infection) is not bool or type(tetanus) is not bool:
        raise ValueError("Status infeksi/tetanus bukan nilai boolean.")
    if key == "infected_wound" and not infection:
        raise ValueError("Model memberikan penilaian tanda infeksi yang bertentangan.")
    description = parsed["clinical_description"]
    if not isinstance(description, str) or not 20 <= len(description.strip()) <= 2000:
        raise ValueError("Deskripsi klinis vision tidak valid.")
    return key, infection, tetanus

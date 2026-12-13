def is_configured_secret(value: str) -> bool:
    """True when the value is non-empty and not an obvious placeholder."""
    normalized = value.strip().lower()
    return bool(normalized) and not any(
        marker in normalized
        for marker in ("...", "your-", "your_", "replace-me", "changeme", "placeholder")
    )

"""Shared handling for Supabase's current API-key format and legacy JWT keys."""


def secret_key_from_env(env: dict[str, str]) -> str:
    """Prefer the new secret-key variable while keeping legacy deployments working."""
    return env.get("SUPABASE_SECRET_KEY", "") or env.get(
        "SUPABASE_SERVICE_ROLE_KEY", ""
    )


def service_headers(api_key: str, *, content_type: str = "application/json") -> dict[str, str]:
    """Build service headers without treating sb_secret keys as JWT Bearer tokens."""
    headers = {"apikey": api_key, "Content-Type": content_type}
    if not api_key.startswith("sb_secret_"):
        headers["Authorization"] = f"Bearer {api_key}"
    return headers

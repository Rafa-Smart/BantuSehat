"""Runtime probes (Gemini ListModels, OCR executables) for the readiness check."""

import os
import shutil
import subprocess

import httpx


def _is_configured_secret(value: str) -> bool:
    normalized = value.strip().lower()
    return bool(normalized) and not any(
        marker in normalized
        for marker in ("...", "your-", "your_", "replace-me", "changeme", "placeholder")
    )


async def is_gemini_runtime_ready(
    api_key: str,
    chat_model: str = "gemini-2.5-flash",
) -> bool:
    """Validate key and the model capabilities the app actually depends on."""
    if not _is_configured_secret(api_key):
        return False
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            page_token = None
            capabilities: dict[str, set[str]] = {}
            # ListModels is paginated; inspect all pages (bounded to avoid a stuck probe).
            for _ in range(5):
                params = {"pageSize": "1000"}
                if page_token:
                    params["pageToken"] = page_token
                response = await client.get(
                    "https://generativelanguage.googleapis.com/v1beta/models",
                    params=params,
                    headers={"x-goog-api-key": api_key},
                )
                response.raise_for_status()
                payload = response.json()
                models = payload.get("models") if isinstance(payload, dict) else None
                if not isinstance(models, list):
                    return False
                for model in models:
                    if isinstance(model, dict) and isinstance(model.get("name"), str):
                        name = model["name"].removeprefix("models/")
                        methods = model.get("supportedGenerationMethods", [])
                        capabilities[name] = set(methods) if isinstance(methods, list) else set()
                page_token = payload.get("nextPageToken")
                if not page_token:
                    break
            chat_candidates = dict.fromkeys(
                model.removeprefix("models/")
                for model in (chat_model, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest")
                if model.strip()
            )
            chat_ready = any("generateContent" in capabilities.get(model, set()) for model in chat_candidates)
            # The 768-dimension database and retrieval contract is pinned to gemini-embedding-001.
            embed_ready = "embedContent" in capabilities.get("gemini-embedding-001", set())
            return chat_ready and embed_ready
    except Exception:
        return False


def is_ocr_runtime_ready() -> bool:
    """Confirm installed OCR executables and the configured language data."""
    if any(shutil.which(command) is None for command in ("tesseract", "pdfinfo", "pdftoppm", "markitdown")):
        return False
    child_env = {
        "PATH": os.environ.get("PATH", ""),
        "LANG": os.environ.get("LANG", "C.UTF-8"),
        "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
    }
    try:
        result = subprocess.run(
            ["tesseract", "--list-langs"],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=child_env,
            timeout=5,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    if result.returncode != 0:
        return False
    available = set(result.stdout.decode("utf-8", errors="replace").splitlines()[1:])
    configured = os.environ.get("TESSERACT_LANGUAGES", "ind+eng").split("+")
    return bool(configured) and all(language in available for language in configured)

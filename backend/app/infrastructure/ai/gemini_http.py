"""HTTP transport for the Gemini REST API (urllib, no extra dependencies)."""

import json
import urllib.request
from typing import Optional

GEMINI_MODELS_URL = "https://generativelanguage.googleapis.com/v1beta/models"


def build_generate_payload(system_text: str, user_text: str, **generation_config) -> dict:
    """generateContent body: system instruction, one user turn and the given generationConfig."""
    return {
        "systemInstruction": {"parts": [{"text": system_text}]},
        "contents": [{"role": "user", "parts": [{"text": user_text}]}],
        "generationConfig": generation_config,
    }


def encode_payload(payload: dict) -> bytes:
    return json.dumps(payload).encode("utf-8")


def _post_json(endpoint: str, api_key: str, data_bytes: bytes, timeout: int) -> dict:
    req = urllib.request.Request(
        endpoint,
        data=data_bytes,
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def post_generate_content(model_name: str, api_key: str, data_bytes: bytes, timeout: int) -> dict:
    return _post_json(f"{GEMINI_MODELS_URL}/{model_name}:generateContent", api_key, data_bytes, timeout)


def post_embed_content(embed_model: str, api_key: str, text: str, dimensions: int, timeout: int = 12) -> dict:
    payload = {
        "content": {"parts": [{"text": text}]},
        "outputDimensionality": dimensions,
    }
    return _post_json(f"{GEMINI_MODELS_URL}/{embed_model}:embedContent", api_key, encode_payload(payload), timeout)

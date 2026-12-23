"""Shared payload builders and HTTP helpers for the Gemini/Groq vision gateways."""

import asyncio
import json
import re
from typing import Any, Dict, Sequence

import httpx

GEMINI_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/models/"


def build_gemini_payload(prompt: str, b64_image: str) -> Dict[str, Any]:
    return {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {
                        "inline_data": {
                            "mime_type": "image/jpeg",
                            "data": b64_image,
                        }
                    },
                ]
            }
        ],
        "generationConfig": {
            "temperature": 0.1,
            "response_mime_type": "application/json",
        },
    }


def build_groq_payload(model: str, prompt: str, b64_image: str, max_tokens: int) -> Dict[str, Any]:
    return {
        "model": model,
        "messages": [
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64_image}"}}
                ]
            }
        ],
        "temperature": 0.0,
        "max_tokens": max_tokens
    }


async def _post_gemini(client: httpx.AsyncClient, endpoint: str, api_key: str, payload: Dict[str, Any]) -> Any:
    """Satu POST Gemini. Ada kunci Gemini di tabel = diputar lewat pool; kosong = ``api_key`` apa adanya."""
    from app.infrastructure.ai.ai_keys import get_ai_key_pool  # lazy: hindari impor melingkar
    from app.infrastructure.ai.ai_rotation import run_async

    pool = get_ai_key_pool()
    if not pool.has_stored_keys("gemini"):
        return await client.post(endpoint, headers={"x-goog-api-key": api_key}, json=payload)
    return await run_async(
        pool, "gemini",
        lambda key: client.post(endpoint, headers={"x-goog-api-key": key}, json=payload),
    )


async def post_gemini_json_with_model_fallback(
    client: httpx.AsyncClient,
    endpoint: str,
    candidate_models: Sequence[str],
    api_key: str,
    payload: Dict[str, Any],
) -> Any:
    """POST to Gemini, falling through candidate models on 404/429/503; return the decoded model JSON."""
    res = None
    for idx, model_name in enumerate(candidate_models):
        model_endpoint = (
            endpoint
            if idx == 0
            else f"{GEMINI_BASE_URL}{model_name}:generateContent"
        )
        res = await _post_gemini(client, model_endpoint, api_key, payload)
        status = getattr(res, "status_code", 200)
        if status in (404, 429, 503):
            await asyncio.sleep(1.5 if status == 429 else 0.2)
            continue
        break
    assert res is not None
    res.raise_for_status()
    data = res.json()
    raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
    return json.loads(raw_text)


def parse_groq_json_content(data: Dict[str, Any]) -> Any:
    """Extract the model JSON from a Groq chat completion, tolerating a markdown code fence."""
    raw_text = data["choices"][0]["message"]["content"]
    cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", raw_text.strip(), flags=re.MULTILINE).strip()
    return json.loads(cleaned)

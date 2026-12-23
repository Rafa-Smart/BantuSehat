"""Klien chat OpenCode Zen (OpenAI-compatible) dengan rotasi kunci dari pool.

Belum diverifikasi terhadap layanan nyata: nama model, bentuk galat 429 dan dukungan gambar harus
dicek dengan kunci OpenCode sungguhan. Karena itu klien ini hanya aktif bila ``OPENCODE_CHAT_MODEL``
diisi dan ada kunci; selain itu ``available()`` False dan rantai AI melewatinya.
"""
from __future__ import annotations

import json
import urllib.request
from typing import Any

from app.core.config import get_settings
from app.core.errors import ThirdPartyServiceError
from app.infrastructure.ai.ai_keys import get_ai_key_pool, has_provider_keys
from app.infrastructure.ai.ai_rotation import run_sync


class OpenCodeChatClient:
    def available(self) -> bool:
        settings = get_settings()
        model = (getattr(settings, "OPENCODE_CHAT_MODEL", "") or "").strip()
        return bool(model) and has_provider_keys("opencode", getattr(settings, "OPENCODE_API_KEY", ""))

    def chat(self, payload: dict[str, Any], timeout: float) -> str:
        """Kirim payload bergaya OpenAI (``messages``...) dan kembalikan teks balasan."""
        settings = get_settings()
        endpoint = f"{settings.OPENCODE_BASE_URL.rstrip('/')}/chat/completions"
        body = json.dumps({**payload, "model": settings.OPENCODE_CHAT_MODEL.strip()}).encode("utf-8")

        def attempt(key: str) -> dict[str, Any]:
            req = urllib.request.Request(
                endpoint, data=body, method="POST",
                headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}",
                         "User-Agent": "HEALTY-Clinical/1.0"})
            with urllib.request.urlopen(req, timeout=timeout) as resp:
                return json.loads(resp.read().decode("utf-8"))

        data = run_sync(get_ai_key_pool(), "opencode", attempt)
        text = (data.get("choices") or [{}])[0].get("message", {}).get("content") or ""
        if not text.strip():
            raise ThirdPartyServiceError("OpenCode mengembalikan respons kosong.")
        return text.strip()

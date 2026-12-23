"""Satu pool kunci AI per proses, dirangkai dari konfigurasi. Titik masuk semua pemanggil AI."""
from __future__ import annotations

from functools import lru_cache

from app.application.services.ai_key_pool import AIKeyPool
from app.core.config import get_settings
from app.core.encryption import DataEncryptor
from app.core.secret_values import is_configured_secret
from app.domain.services.ai_routing import GEMINI, GROQ, OPENCODE
from app.infrastructure.ai.groq_key_pool import parse_groq_api_keys
from app.infrastructure.ai.supabase_ai_key_store import SupabaseAIKeyStore


def aad_for(provider: str) -> str:
    """AAD mengikat ciphertext ke penyedianya: kunci Groq tidak bisa ditempel ke baris Gemini."""
    return f"ai_provider_keys:{provider}"


def env_keys(provider: str) -> list[str]:
    settings = get_settings()
    raw = {GEMINI: getattr(settings, "GEMINI_API_KEY", ""), GROQ: getattr(settings, "GROQ_API_KEY", ""),
           OPENCODE: getattr(settings, "OPENCODE_API_KEY", "")}.get(provider, "")
    # Pemisah koma/baris berlaku untuk semua penyedia. Placeholder template (mis. "AIzaSy...")
    # bukan kunci: tanpa saringan ini /ready melaporkan Gemini aktif padahal tidak ada kunci.
    return [key for key in parse_groq_api_keys(raw) if is_configured_secret(key)]


@lru_cache()
def get_ai_key_pool() -> AIKeyPool:
    settings = get_settings()
    encryptor = DataEncryptor.from_settings(settings)
    store = SupabaseAIKeyStore(settings.SUPABASE_URL, settings.SUPABASE_SERVICE_ROLE_KEY)
    # Tanpa DATA_ENCRYPTION_KEY tabel tidak bisa dibaca: pool memakai kunci env saja.
    active_store = store if (store.configured and encryptor.is_configured) else None
    return AIKeyPool(active_store, lambda token, provider: encryptor.decrypt_text(token, aad=aad_for(provider)),
                     env_keys, ttl=float(getattr(settings, "AI_KEY_CACHE_SECONDS", 60) or 60))


def has_provider_keys(provider: str, configured: object = None) -> bool:
    """Penyedia dianggap siap bila ada kunci konfigurasi/env ATAU kunci aktif di tabel."""
    return bool(configured) or get_ai_key_pool().has_stored_keys(provider)


def provider_possible(provider: str, configured: object = None) -> bool:
    """Dipakai komposisi saat start: penyedia perlu dipasang bila ada kunci env ATAU tabel kunci
    terhubung, supaya kunci yang ditambahkan nanti langsung terpakai tanpa restart."""
    return bool(configured) or get_ai_key_pool().has_store

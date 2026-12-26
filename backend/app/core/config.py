from functools import lru_cache
from pathlib import Path
from typing import List
from pydantic import AliasChoices, Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from app.core.secret_values import is_configured_secret
from app.core.supabase_credentials import is_local_dev_key, uses_local_dev_data_key

_PROJECT_ROOT = Path(__file__).resolve().parents[3]
_ROOT_ENV_FILE = _PROJECT_ROOT / ".env"
_ENV_FILE = _ROOT_ENV_FILE if _ROOT_ENV_FILE.exists() else _PROJECT_ROOT / "backend" / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )
    PROJECT_NAME: str = "MediCore AI"
    VERSION: str = "1.0.10"
    ENVIRONMENT: str = "development"
    PUBLIC_WEB_URL: str = "https://www.bantusehat.web.id"

    # Server Binding
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    # Jangan gunakan wildcard ketika credentials/token diaktifkan.
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:5173"]

    # Supabase Settings
    SUPABASE_URL: str = ""
    # URL Supabase yang dapat dibuka browser/HP. Kosong = sama dengan SUPABASE_URL.
    # Di docker compose, SUPABASE_URL adalah alamat internal antar-container.
    SUPABASE_PUBLIC_URL: str = ""
    SUPABASE_ANON_KEY: str = Field(
        default="",
        validation_alias=AliasChoices("SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY"),
    )
    SUPABASE_SERVICE_ROLE_KEY: str = Field(
        default="",
        validation_alias=AliasChoices("SUPABASE_SECRET_KEY", "SUPABASE_SERVICE_ROLE_KEY"),
    )

    # Google AI Studio
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-2.5-flash"

    # Groq Cloud (Free Tier LPU)
    GROQ_API_KEY: str = ""
    GROQ_CHAT_MODEL: str = "qwen/qwen3.8-27b"
    GROQ_VISION_MODEL: str = "qwen/qwen3.8-27b"

    # OpenCode Zen (OpenAI-compatible). Kunci utama diatur lewat tabel ai_provider_keys.
    OPENCODE_API_KEY: str = ""
    OPENCODE_BASE_URL: str = "https://opencode.ai/zen/v1"
    OPENCODE_CHAT_MODEL: str = ""

    # Rotasi kunci AI: cache tabel (detik) dan urutan penyedia per kemampuan (kosong = bawaan).
    AI_KEY_CACHE_SECONDS: int = 60
    AI_CHAT_PROVIDER_ORDER: str = ""
    AI_VISION_PROVIDER_ORDER: str = ""

    # Optional SATUSEHAT client. Disabled unless a verified partner explicitly enables it.
    SATUSEHAT_ENABLED: bool = False
    SATUSEHAT_ENVIRONMENT: str = "sandbox"
    SATUSEHAT_CLIENT_ID: str = ""
    SATUSEHAT_CLIENT_SECRET: str = ""
    SATUSEHAT_ORGANIZATION_ID: str = ""

    # Pencarian obat live ke Cek BPOM (registrasi produk saja). Matikan bila endpoint berubah.
    MEDICINE_LIVE_BPOM_ENABLED: bool = True
    REMINDER_DRAFTS_ENABLED: bool = True
    # Rekomendasi obat dari chat (daftar data obat dari BPOM). Sakelar operasional, default mati.
    MEDICINE_RECOMMENDATION_ENABLED: bool = False

    # Telegram Bot (@BantuSehatBot) untuk notifikasi pengingat obat & perawatan luka
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_BOT_USERNAME: str = "BantuSehatBot"
    TELEGRAM_DISPATCH_SECRET: str = ""
    # Dokumentasi API (/docs, /redoc, /openapi.json) mati secara default. Nyalakan hanya untuk pengembangan lokal dengan API_DOCS_ENABLED=true.
    API_DOCS_ENABLED: bool = False
    # Optional per-scheduler secrets. When empty, the endpoint falls back to
    # TELEGRAM_DISPATCH_SECRET so existing deployments keep working.
    WEB_PUSH_DISPATCH_SECRET: str = ""
    CONSULTATION_DISPATCH_SECRET: str = ""
    TELEGRAM_WEBHOOK_SECRET_TOKEN: str = ""
    TELEGRAM_WEBHOOK_PUBLIC_URL: str = "https://rafa-smart-ai-healty-backend.hf.space/api/v1/telegram/webhook"
    WEB_PUSH_VAPID_PUBLIC_KEY: str = ""
    WEB_PUSH_VAPID_PRIVATE_KEY: str = ""
    WEB_PUSH_VAPID_SUBJECT: str = "mailto:admin@bantusehat.web.id"
    DAILY_API_KEY: str = ""

    # Application-level AEAD encryption (versioned keys for rotation)
    DATA_ENCRYPTION_KEY: str = ""
    DATA_ENCRYPTION_KEYS: str = ""
    DATA_ENCRYPTION_ACTIVE_KEY_ID: str = ""

    @field_validator("GEMINI_API_KEY", "GROQ_API_KEY", "OPENCODE_API_KEY")
    @classmethod
    def _drop_placeholder_keys(cls, value: str) -> str:
        """Nilai contoh .env.example (mis. "AIzaSy...") bukan kunci. Tanpa ini setiap pemakai
        (chat, vision, embedding, readiness) mencoba memanggil penyedia dengan kunci palsu."""
        parts = [p.strip() for p in str(value or "").replace("\n", ",").split(",")]
        return ",".join(p for p in parts if p and is_configured_secret(p))


def assert_production_safe(settings: Settings) -> None:
    """Gagal start bila produksi memakai kunci Supabase lokal yang publik."""
    if settings.ENVIRONMENT.strip().lower() != "production":
        return
    if is_local_dev_key(settings.SUPABASE_SERVICE_ROLE_KEY) or is_local_dev_key(settings.SUPABASE_ANON_KEY):
        raise RuntimeError(
            "Kunci Supabase lokal (docker compose) tidak boleh dipakai di produksi. "
            "Isi SUPABASE_SECRET_KEY dan SUPABASE_PUBLISHABLE_KEY dari proyek Supabase cloud."
        )
    if uses_local_dev_data_key(settings.DATA_ENCRYPTION_KEY, settings.DATA_ENCRYPTION_KEYS):
        raise RuntimeError(
            "Kunci enkripsi lokal (docker compose) tidak boleh dipakai di produksi. "
            "Isi DATA_ENCRYPTION_KEY dengan kunci acak milik Anda sendiri."
        )


@lru_cache()
def get_settings() -> Settings:
    settings = Settings()
    assert_production_safe(settings)
    return settings

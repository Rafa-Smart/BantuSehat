import os
from functools import lru_cache
from typing import List
from pydantic import AliasChoices, Field
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "MediCore AI"
    VERSION: str = "1.0.2"
    ENVIRONMENT: str = "development"
    
    # Server Binding
    BACKEND_HOST: str = "0.0.0.0"
    BACKEND_PORT: int = 8000
    # Jangan gunakan wildcard ketika credentials/token diaktifkan.
    CORS_ORIGINS: List[str] = ["http://localhost:3000", "http://localhost:5173"]

    # Supabase Settings
    SUPABASE_URL: str = ""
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

    # Optional SATUSEHAT client. Disabled unless a verified partner explicitly enables it.
    SATUSEHAT_ENABLED: bool = False
    SATUSEHAT_ENVIRONMENT: str = "sandbox"
    SATUSEHAT_CLIENT_ID: str = ""
    SATUSEHAT_CLIENT_SECRET: str = ""
    SATUSEHAT_ORGANIZATION_ID: str = ""

    # Telegram Bot (@BantuSehatBot) untuk notifikasi pengingat obat & perawatan luka
    TELEGRAM_BOT_TOKEN: str = ""
    TELEGRAM_BOT_USERNAME: str = "BantuSehatBot"
    TELEGRAM_DISPATCH_SECRET: str = ""

    class Config:
        # Menemukan .env baik saat dijalankan dari project root maupun backend/
        env_file = (
            os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), ".env")
            if os.path.exists(os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))), ".env"))
            else os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), ".env")
        )
        env_file_encoding = "utf-8"
        extra = "ignore"

@lru_cache()
def get_settings() -> Settings:
    return Settings()

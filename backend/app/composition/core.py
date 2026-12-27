"""Shared composition: Supabase client, encryption, AI service, auth, consent and account wiring."""

from functools import lru_cache
from typing import TYPE_CHECKING

from app.application.use_cases.consume_patient_rate_limit import ConsumePatientRateLimitUseCase
from app.application.use_cases.delete_patient_account import DeletePatientAccountUseCase
from app.application.use_cases.get_patient_consent import GetPatientConsentUseCase
from app.application.use_cases.manage_account_label import ManageAccountLabelUseCase
from app.application.use_cases.record_patient_consent import RecordPatientConsentUseCase
from app.application.use_cases.withdraw_patient_consent import WithdrawPatientConsentUseCase
from app.core.config import get_settings
from app.infrastructure.ai.ai_keys import provider_possible
from app.domain.repositories.base_clinical_ai_service import BaseClinicalAIService
from app.infrastructure.ai.gemini_clinical_service import GeminiClinicalService
from app.infrastructure.ai.groq_clinical_service import GroqClinicalService
from app.infrastructure.database.supabase_account_label_repository import SupabaseAccountLabelRepository
from app.infrastructure.database.supabase_client import SupabaseClient
from app.infrastructure.database.supabase_knowledge_repository import SupabaseKnowledgeRepository
from app.infrastructure.database.supabase_medical_scan_storage import SupabaseMedicalScanStorage
from app.infrastructure.database.supabase_patient_account_repository import SupabasePatientAccountRepository
from app.infrastructure.database.supabase_patient_consent_repository import SupabasePatientConsentRepository
from app.infrastructure.database.supabase_patient_rate_limit_repository import SupabasePatientRateLimitRepository
from app.infrastructure.database.supabase_telegram_profile_repository import (
    SupabaseTelegramProfileRepository,
)

if TYPE_CHECKING:  # annotation-only imports; runtime imports stay lazy in the providers
    from app.infrastructure.database.cached_patient_consent_repository import CachedPatientConsentRepository
    from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
    from app.core.encryption import DataEncryptor
    from app.infrastructure.auth.supabase_jwks_token_verifier import SupabaseJwksTokenVerifier
    from app.infrastructure.database.supabase_patient_profile_repository import SupabasePatientProfileRepository


@lru_cache()
def get_supabase_client() -> SupabaseClient:
    return SupabaseClient()


@lru_cache()
def get_gemini_service() -> BaseClinicalAIService:
    settings = get_settings()
    if provider_possible("groq", getattr(settings, "GROQ_API_KEY", "")):
        return GroqClinicalService()
    return GeminiClinicalService()


def install_scan_summary_ai() -> None:
    """Pasang layanan AI untuk ringkasan awam hasil scan (dipanggil saat server start, bukan saat impor)."""
    from app.application.use_cases.scan_patient_summary import register_summary_ai
    register_summary_ai(get_gemini_service)
    from app.application.use_cases.lab_source_image import register_lab_image_storage
    from app.infrastructure.vision.lab_image_jpeg import to_clean_jpeg
    register_lab_image_storage(get_medical_scan_storage, to_clean_jpeg)


@lru_cache()
def get_data_encryptor() -> "DataEncryptor":
    from app.core.encryption import DataEncryptor
    return DataEncryptor.from_settings(get_settings())


def get_knowledge_repository() -> SupabaseKnowledgeRepository:
    client = get_supabase_client()
    return SupabaseKnowledgeRepository(client)


def get_medical_scan_storage() -> SupabaseMedicalScanStorage:
    return SupabaseMedicalScanStorage(get_supabase_client())


def get_patient_profile_repository() -> "SupabasePatientProfileRepository":
    from app.infrastructure.database.supabase_patient_profile_repository import SupabasePatientProfileRepository
    return SupabasePatientProfileRepository(get_supabase_client(), get_data_encryptor())


def get_telegram_profile_repository() -> SupabaseTelegramProfileRepository:
    return SupabaseTelegramProfileRepository(get_supabase_client())


def get_manage_account_label_use_case() -> ManageAccountLabelUseCase:
    return ManageAccountLabelUseCase(
        SupabaseAccountLabelRepository(get_supabase_client())
    )


def get_delete_patient_account_use_case() -> DeletePatientAccountUseCase:
    return DeletePatientAccountUseCase(
        SupabasePatientAccountRepository(get_supabase_client())
    )


def get_consume_patient_rate_limit_use_case() -> ConsumePatientRateLimitUseCase:
    return ConsumePatientRateLimitUseCase(
        SupabasePatientRateLimitRepository(get_supabase_client())
    )


@lru_cache()
def _shared_consent_cache():
    """Satu cache persetujuan per proses agar berlaku antar-request."""
    from app.infrastructure.database.cached_patient_consent_repository import ConsentCache

    return ConsentCache()


def get_patient_consent_repository() -> "CachedPatientConsentRepository":
    from app.infrastructure.database.cached_patient_consent_repository import CachedPatientConsentRepository

    return CachedPatientConsentRepository(
        SupabasePatientConsentRepository(get_supabase_client()), _shared_consent_cache()
    )


def get_patient_consent_use_case() -> GetPatientConsentUseCase:
    return GetPatientConsentUseCase(get_patient_consent_repository())


def get_record_patient_consent_use_case() -> RecordPatientConsentUseCase:
    return RecordPatientConsentUseCase(get_patient_consent_repository())


def get_withdraw_patient_consent_use_case() -> WithdrawPatientConsentUseCase:
    return WithdrawPatientConsentUseCase(get_patient_consent_repository())


async def close_shared_http_clients() -> None:
    """Dipanggil saat aplikasi berhenti: tutup pool koneksi HTTP bersama."""
    from app.infrastructure.http.pooled_client import close_shared_clients

    await close_shared_clients()


@lru_cache()
def _shared_token_verifier() -> "SupabaseJwksTokenVerifier":
    """Satu instance per proses agar cache JWKS berlaku antar-request."""
    from app.infrastructure.auth.supabase_jwks_token_verifier import SupabaseJwksTokenVerifier

    settings = get_settings()
    return SupabaseJwksTokenVerifier(settings.SUPABASE_URL, settings.SUPABASE_ANON_KEY)


async def get_token_verifier() -> "SupabaseJwksTokenVerifier":
    return _shared_token_verifier()


async def get_patient_access() -> "AuthorizePatientAccessUseCase":
    from app.application.use_cases.authorize_patient_access import AuthorizePatientAccessUseCase
    from app.infrastructure.database.supabase_patient_access_repository import (
        SupabasePatientAccessRepository,
    )

    return AuthorizePatientAccessUseCase(SupabasePatientAccessRepository(get_supabase_client()))

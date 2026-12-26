"""SOAP composition: RME/SOAP repository, preview, save, render, sharing and doctor handshake."""

from functools import lru_cache
from typing import TYPE_CHECKING

from app.application.use_cases.claim_doctor_handshake_session import ClaimDoctorHandshakeSessionUseCase
from app.application.use_cases.complete_doctor_handshake_session import CompleteDoctorHandshakeSessionUseCase
from app.application.use_cases.create_doctor_handshake_session import CreateDoctorHandshakeSessionUseCase
from app.application.use_cases.generate_soap_preview import GenerateSoapPreviewUseCase
from app.application.use_cases.get_doctor_handshake_status import GetDoctorHandshakeStatusUseCase
from app.application.use_cases.render_soap_document import RenderSoapDocumentUseCase
from app.composition.core import (
    get_data_encryptor,
    get_gemini_service,
    get_patient_profile_repository,
    get_supabase_client,
)
from app.composition.radar import get_find_nearby_facilities_use_case
from app.core.config import get_settings
from app.infrastructure.database.supabase_doctor_handshake_repository import SupabaseDoctorHandshakeRepository
from app.infrastructure.database.supabase_soap_repository import SupabaseSoapRepository

if TYPE_CHECKING:  # annotation-only imports; runtime imports stay lazy in the providers
    from app.application.use_cases.manage_soap_groups import ManageSoapGroupsUseCase
    from app.application.use_cases.soap_chat_context.group_resolver import ResolveSoapGroupChatContextUseCase
    from app.application.use_cases.share_soap_bundle import ShareSoapBundleUseCase
    from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase
    from app.application.use_cases.edit_soap_record import EditSoapRecordUseCase
    from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
    from app.application.use_cases.save_to_soap import SaveToSoapUseCase
    from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase


@lru_cache()
def get_soap_repository() -> SupabaseSoapRepository:
    client = get_supabase_client()
    return SupabaseSoapRepository(client, encryptor=get_data_encryptor())


def get_soap_share_use_case() -> "ShareSoapRecordUseCase":
    from app.application.use_cases.share_soap_record import ShareSoapRecordUseCase
    from app.infrastructure.database.supabase_soap_share_repository import SupabaseSoapShareRepository
    return ShareSoapRecordUseCase(
        get_soap_repository(),
        SupabaseSoapShareRepository(get_supabase_client(), encryptor=get_data_encryptor()),
        profiles=get_patient_profile_repository(),
    )


def get_manage_soap_groups_use_case() -> "ManageSoapGroupsUseCase":
    from app.application.use_cases.manage_soap_groups import ManageSoapGroupsUseCase
    from app.infrastructure.database.supabase_soap_group_repository import SupabaseSoapGroupRepository
    from app.infrastructure.security.data_text_cipher import DataTextCipher

    return ManageSoapGroupsUseCase(
        SupabaseSoapGroupRepository(get_supabase_client()),
        get_soap_repository(),
        DataTextCipher(get_data_encryptor()),
    )


def get_soap_group_chat_context_resolver() -> "ResolveSoapGroupChatContextUseCase":
    from app.application.use_cases.soap_chat_context.group_resolver import ResolveSoapGroupChatContextUseCase
    from app.infrastructure.database.supabase_soap_group_repository import SupabaseSoapGroupRepository
    from app.infrastructure.security.data_text_cipher import DataTextCipher

    return ResolveSoapGroupChatContextUseCase(
        SupabaseSoapGroupRepository(get_supabase_client()),
        get_soap_repository(),
        DataTextCipher(get_data_encryptor()),
    )


def get_soap_share_bundle_use_case() -> "ShareSoapBundleUseCase":
    from app.application.use_cases.share_soap_bundle import ShareSoapBundleUseCase
    from app.infrastructure.database.supabase_soap_share_bundle_repository import (
        SupabaseSoapShareBundleRepository,
    )
    return ShareSoapBundleUseCase(
        get_soap_repository(),
        SupabaseSoapShareBundleRepository(get_supabase_client()),
        single=get_soap_share_use_case(),
    )


async def get_generate_soap_preview_use_case() -> GenerateSoapPreviewUseCase:
    soap_repo = get_soap_repository()
    radar_use_case = await get_find_nearby_facilities_use_case()
    return GenerateSoapPreviewUseCase(soap_repository=soap_repo, radar_use_case=radar_use_case)


def get_collect_soap_evidence_use_case() -> "CollectSoapEvidenceUseCase":
    from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase
    return CollectSoapEvidenceUseCase(soap_repo=get_soap_repository())


def get_generate_soap_narrative_use_case() -> "GenerateSoapNarrativeUseCase":
    from app.application.use_cases.generate_soap_narrative import GenerateSoapNarrativeUseCase
    return GenerateSoapNarrativeUseCase(ai_service=get_gemini_service())


def get_edit_soap_record_use_case() -> "EditSoapRecordUseCase":
    from app.application.use_cases.edit_soap_record import EditSoapRecordUseCase
    return EditSoapRecordUseCase(
        soap_repo=get_soap_repository(),
        narrator=get_generate_soap_narrative_use_case(),
    )


def get_save_to_soap_use_case() -> "SaveToSoapUseCase":
    from app.application.use_cases.save_to_soap import SaveToSoapUseCase
    return SaveToSoapUseCase(
        soap_repo=get_soap_repository(),
        collector=get_collect_soap_evidence_use_case(),
        narrator=get_generate_soap_narrative_use_case(),
    )


async def get_render_soap_document_use_case() -> RenderSoapDocumentUseCase:
    soap_repo = get_soap_repository()
    from app.infrastructure.document.medical_document_renderer import MedicalDocumentRenderer
    return RenderSoapDocumentUseCase(soap_repository=soap_repo, renderer=MedicalDocumentRenderer())


@lru_cache()
def get_doctor_handshake_repository() -> SupabaseDoctorHandshakeRepository:
    client = get_supabase_client()
    return SupabaseDoctorHandshakeRepository(client)


async def get_create_doctor_handshake_use_case() -> CreateDoctorHandshakeSessionUseCase:
    repo = get_doctor_handshake_repository()
    settings = get_settings()
    return CreateDoctorHandshakeSessionUseCase(
        handshake_repo=repo, public_web_url=settings.PUBLIC_WEB_URL
    )


async def get_claim_doctor_handshake_use_case() -> ClaimDoctorHandshakeSessionUseCase:
    repo = get_doctor_handshake_repository()
    return ClaimDoctorHandshakeSessionUseCase(handshake_repo=repo)


async def get_complete_doctor_handshake_use_case() -> CompleteDoctorHandshakeSessionUseCase:
    repo = get_doctor_handshake_repository()
    return CompleteDoctorHandshakeSessionUseCase(handshake_repo=repo)


async def get_doctor_handshake_status_use_case() -> GetDoctorHandshakeStatusUseCase:
    repo = get_doctor_handshake_repository()
    return GetDoctorHandshakeStatusUseCase(handshake_repo=repo)

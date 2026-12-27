"""Identitas pasien pada catatan milik sendiri: umur dan NIK tersamar mengikuti profil terkini.

Catatan lama menyimpan umur kosong dan NIK "Belum tersedia" karena profil saat itu belum terbaca
lengkap. Hanya jalur pemilik yang memakai ini; tampilan dokter tetap mengikuti pilihan berbagi.
"""

import logging
from typing import Any, Optional

from app.composition.soap import get_patient_profile_repository
from app.domain.entities.patient_profile import mask_nik
from app.presentation.api.v1.routers.soap.scan_media import attach_scan_images
from app.presentation.api.v1.schemas.soap_schemas import SoapPreviewResponse

logger = logging.getLogger(__name__)
_NO_NIK = {"", "belum tersedia"}


async def attach_patient_identity(response: SoapPreviewResponse, owner_id: str) -> SoapPreviewResponse:
    needs_age = response.patient_age is None
    needs_nik = response.patient_nik_masked.strip().lower() in _NO_NIK
    needs_gender = not response.patient_gender
    if not (needs_age or needs_nik or needs_gender):
        return response
    try:
        profile = await get_patient_profile_repository().get_medical_profile(owner_id)
    except Exception as exc:  # identitas hanya pelengkap tampilan; catatan tetap dibuka
        logger.info("Profil pasien untuk identitas SOAP tidak terbaca (%s).", type(exc).__name__)
        return response
    if needs_age:
        response.patient_age = profile.age_years()
    if needs_nik:
        response.patient_nik_masked = mask_nik(profile.nik) or response.patient_nik_masked
    if needs_gender:
        response.patient_gender = profile.gender or None
    return response


async def attach_owner_view(response: SoapPreviewResponse, owner_id: str) -> SoapPreviewResponse:
    """Respons catatan untuk pemiliknya: foto scan bertanda tangan dan identitas terkini."""
    return await attach_patient_identity(await attach_scan_images(response, owner_id), owner_id)

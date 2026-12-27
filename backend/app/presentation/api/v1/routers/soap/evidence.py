from fastapi import APIRouter, Depends, HTTPException, status

from app.application.use_cases.collect_soap_evidence import CollectSoapEvidenceUseCase
from app.application.use_cases.save_to_soap import SaveToSoapInput, SaveToSoapUseCase
from app.application.use_cases.manage_soap_groups import ManageSoapGroupsUseCase
from app.core.errors import ThirdPartyServiceError
from app.presentation.api.v1.routers.soap.mappers import _soap_record_response, _to_sources_input
from app.presentation.api.v1.routers.soap.patient_identity import attach_owner_view
from app.presentation.api.v1.schemas.soap_schemas import (
    EvidenceItemResponse,
    SoapEvidencePreviewResponse,
    SoapPreviewResponse,
    SoapSaveRequest,
    SoapSourcesRequest,
)
from app.presentation.dependencies import (
    get_collect_soap_evidence_use_case,
    get_manage_soap_groups_use_case,
    get_save_to_soap_use_case,
)
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit

router = APIRouter()


@router.post(
    "/evidence/preview",
    response_model=SoapEvidencePreviewResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("soap_evidence_preview", per_minute=20, per_hour=100)),
    ],
)
async def preview_soap_evidence(
    req: SoapSourcesRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: CollectSoapEvidenceUseCase = Depends(get_collect_soap_evidence_use_case),
) -> SoapEvidencePreviewResponse:
    try:
        bundle, _ = await use_case.execute(_to_sources_input(authenticated_user, req))
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Data klinis belum dapat dimuat.") from None

    return SoapEvidencePreviewResponse(
        profile=bundle.profile,
        items=[
            EvidenceItemResponse(
                source_type=item.source_type,
                source_id=item.source_id,
                captured_at=item.captured_at,
                title=item.title,
                facts=item.facts,
                quality=item.quality,
                missing=item.missing,
            )
            for item in bundle.items
        ],
        completeness=bundle.completeness,
    )


@router.post(
    "/save",
    response_model=SoapPreviewResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("soap_save_ai", per_minute=6, per_hour=30)),
    ],
)
async def save_to_soap(
    req: SoapSaveRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: SaveToSoapUseCase = Depends(get_save_to_soap_use_case),
    groups: ManageSoapGroupsUseCase = Depends(get_manage_soap_groups_use_case),
) -> SoapPreviewResponse:
    try:
        result = await use_case.execute(
            SaveToSoapInput(
                user_id=authenticated_user,
                mode=req.mode,
                target_record_id=req.target_record_id,
                sources=_to_sources_input(authenticated_user, req.sources),
            )
        )
    except PermissionError as exc:
        raise HTTPException(status_code=403, detail=str(exc)) from None
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from None
    except ThirdPartyServiceError:
        raise HTTPException(status_code=503, detail="Dokumen SOAP belum berhasil disimpan. Coba lagi.") from None

    # Rekam baru selalu masuk grup (grup yang dipilih, atau grup baru). Rekam yang ditambah
    # (append) tetap di grupnya kecuali pasien memilih grup lain.
    if req.group_id or req.new_group_name or req.mode == "new":
        try:
            await groups.assign_record(
                authenticated_user, str(result.record.id), req.group_id, req.new_group_name
            )
        except LookupError as exc:
            raise HTTPException(status_code=404, detail=str(exc)) from None
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc)) from None
        except ThirdPartyServiceError:
            raise HTTPException(
                status_code=503,
                detail="SOAP tersimpan, tetapi belum masuk grup. Pindahkan dari halaman SOAP.",
            ) from None

    return await attach_owner_view(_soap_record_response(result.record), result.record.user_id)

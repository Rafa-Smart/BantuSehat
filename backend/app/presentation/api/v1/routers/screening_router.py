import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.ip_rate_limiting import ip_rate_limit
from app.application.use_cases.screening.screening_engine import ScreeningEngine, ScreeningModuleUnavailable
from app.application.use_cases.screening.explain_screening_result import explain_screening_result
from app.application.use_cases.screening.save_screening_record import SaveScreeningRecordUseCase
from app.application.use_cases.screening.get_screening_history import GetScreeningHistoryUseCase
from app.application.use_cases.screening.delete_screening_record import DeleteScreeningRecordUseCase
from app.application.use_cases.screening.save_verified_screening_record import SaveVerifiedScreeningRecordUseCase
from app.presentation.patient_security import get_current_user_id, get_optional_user_id
from app.presentation.patient_consent_security import require_patient_consent
from app.presentation.dependencies import (
    get_save_screening_record_use_case,
    get_screening_history_use_case,
    get_delete_screening_record_use_case,
    get_screening_repository,
    get_screening_catalog_repository,
)
from app.domain.repositories.base_screening_repository import BaseScreeningRepository
from app.domain.screening.answer_validation import ScreeningAnswersError
from app.presentation.api.v1.schemas.screening_schemas import (
    EvaluateScreeningRequest,
    EvaluateScreeningResponse,
    NextQuestionRequest,
    NextQuestionResponse,
    ScreeningModuleSummary,
    ScreeningRecordItem,
    ScreeningHistorySummarySchema,
    ScreeningHistoryResponse,
    SaveScreeningRecordRequest,
    DeleteScreeningRecordResponse,
)

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/screening", tags=["Pusat Deteksi Dini"])
engine = ScreeningEngine()
catalog_repo = get_screening_catalog_repository()


def _to_record_item(r) -> ScreeningRecordItem:
    return ScreeningRecordItem(
        id=r.id,
        user_id=r.user_id,
        module_id=r.module_id,
        module_version=r.module_version,
        catalog_source=r.catalog_source,
        module_title=r.module_title,
        category=r.category,
        risk_level=r.risk_level,
        score=r.score,
        answers=r.answers,
        triggered_rules=r.triggered_rules,
        red_flags=r.red_flags,
        handoff_triggers=r.handoff_triggers,
        title=r.title,
        summary=r.summary,
        next_steps=r.next_steps,
        disclaimer=r.disclaimer,
        created_at=r.created_at.isoformat() if r.created_at else None,
        updated_at=r.updated_at.isoformat() if r.updated_at else None,
    )


@router.get(
    "/modules",
    response_model=List[ScreeningModuleSummary],
    dependencies=[Depends(ip_rate_limit("screening_modules", per_minute=120))],
)
async def list_screening_modules():
    """Daftar modul skrining mandiri aktif (keluhan ringan & penyakit kronis prioritas)."""
    await engine.ensure_loaded_from_supabase(catalog_repo)
    return engine.list_modules()


@router.post(
    "/{module_id}/next",
    response_model=NextQuestionResponse,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("screening_write", per_minute=30, per_hour=300)),
    ],
)
async def get_next_screening_question(module_id: str, payload: NextQuestionRequest):
    """Mendapatkan pertanyaan skrining berikutnya secara adaptif."""
    await engine.ensure_loaded_from_supabase(catalog_repo)
    try:
        next_q = engine.next_question(module_id, payload.answers)
        return NextQuestionResponse(
            module_id=module_id,
            next_question=next_q,
            is_completed=next_q is None,
        )
    except KeyError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Modul skrining tidak ditemukan.")
    except ScreeningModuleUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc


async def _auto_save_screening_result(
    *,
    save_use_case: SaveScreeningRecordUseCase,
    authenticated_user: str,
    module_id: str,
    answers: dict,
    result: dict,
) -> bool:
    try:
        module_info = next((m for m in engine.list_modules() if m["id"] == module_id), None)
        module_title = module_info["title"] if module_info else module_id.replace("_", " ").title()
        saved_record = await save_use_case.execute(
            user_id=authenticated_user,
            module_id=module_id,
            module_title=module_title,
            risk_level=result.get("risk_level", "low"),
            score=result.get("score", 0),
            module_version=result.get("module_version"),
            catalog_source=result.get("catalog_source"),
            answers=answers,
            triggered_rules=result.get("triggered_rules", []),
            red_flags=result.get("red_flags", []),
            handoff_triggers=result.get("handoff_triggers", []),
            title=result.get("title", f"Hasil Skrining {module_title}"),
            summary=result.get("summary", ""),
            next_steps=result.get("next_steps", []),
            disclaimer=result.get("disclaimer", ""),
        )
        result["record_id"] = saved_record.id
        return True
    except Exception:
        logger.warning("Auto-save riwayat skrining %s gagal karena layanan penyimpanan tidak tersedia.", module_id)
        return False


@router.post(
    "/{module_id}/evaluate",
    response_model=EvaluateScreeningResponse,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("screening_write", per_minute=30, per_hour=300)),
    ],
)
async def evaluate_screening_session(
    module_id: str,
    payload: EvaluateScreeningRequest,
    authenticated_user: Optional[str] = Depends(get_optional_user_id),
    save_use_case: SaveScreeningRecordUseCase = Depends(get_save_screening_record_use_case),
):
    """Mengevaluasi hasil tanya jawab skrining mandiri. Jika user login, riwayat otomatis disimpan."""
    await engine.ensure_loaded_from_supabase(catalog_repo)
    try:
        result = engine.evaluate_screening(module_id, payload.answers)
    except KeyError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Modul skrining tidak ditemukan.")
    except ScreeningModuleUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ScreeningAnswersError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail={"message": str(exc), "missing_question_ids": exc.missing_question_ids,
                    "invalid_question_ids": exc.invalid_question_ids},
        ) from exc

    if authenticated_user:
        result["history_saved"] = await _auto_save_screening_result(
            save_use_case=save_use_case,
            authenticated_user=authenticated_user,
            module_id=module_id,
            answers=payload.answers,
            result=result,
        )

    return EvaluateScreeningResponse(**result)


@router.get("/history", response_model=ScreeningHistoryResponse)
async def get_screening_history(
    module_id: Optional[str] = Query(None, description="Filter berdasarkan ID modul skrining"),
    category: Optional[str] = Query(None, description="Filter berdasarkan kategori (mild/chronic)"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    authenticated_user: str = Depends(get_current_user_id),
    use_case: GetScreeningHistoryUseCase = Depends(get_screening_history_use_case),
):
    """Mengambil riwayat pemeriksaan skrining dan pemantauan risiko kesehatan pasien."""
    result = await use_case.execute(
        user_id=authenticated_user,
        module_id=module_id,
        category=category,
        limit=limit,
        offset=offset,
    )

    items = [_to_record_item(r) for r in result.records]
    summary_schema = ScreeningHistorySummarySchema(
        total_records=result.summary.total_records,
        latest_risk_level=result.summary.latest_risk_level,
        high_or_emergency_count=result.summary.high_or_emergency_count,
        by_risk_level=result.summary.by_risk_level,
        by_category=result.summary.by_category,
    )

    return ScreeningHistoryResponse(records=items, summary=summary_schema)


@router.get("/history/{record_id}", response_model=ScreeningRecordItem)
async def get_screening_record_detail(
    record_id: str,
    authenticated_user: str = Depends(get_current_user_id),
    repo: BaseScreeningRepository = Depends(get_screening_repository),
):
    """Mengambil rincian lengkap satu sesi skrining historis beserta jawaban dan temuan klinis."""
    record = await repo.get_record_by_id(record_id, authenticated_user)
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Rekam riwayat skrining tidak ditemukan atau bukan milik Anda.",
        )
    return _to_record_item(record)


@router.post(
    "/history",
    response_model=ScreeningRecordItem,
    status_code=status.HTTP_201_CREATED,
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("screening_write", per_minute=30, per_hour=300)),
    ],
)
async def save_screening_record_manual(
    payload: SaveScreeningRecordRequest,
    authenticated_user: str = Depends(get_current_user_id),
    save_use_case: SaveScreeningRecordUseCase = Depends(get_save_screening_record_use_case),
):
    """Sinkronisasi hasil; server menghitung ulang dari katalog aktif."""
    await engine.ensure_loaded_from_supabase(catalog_repo)
    try:
        record = await SaveVerifiedScreeningRecordUseCase(engine, save_use_case).execute(
            authenticated_user, payload.module_id, payload.answers, payload.module_version,
        )
        return _to_record_item(record)
    except KeyError:
        raise HTTPException(status_code=404, detail="Modul skrining tidak ditemukan.")
    except ScreeningModuleUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ScreeningAnswersError as val_err:
        raise HTTPException(status_code=422, detail={"message": str(val_err),
            "missing_question_ids": val_err.missing_question_ids,
            "invalid_question_ids": val_err.invalid_question_ids}) from val_err
    except ValueError as val_err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(val_err)) from val_err


@router.delete("/history/{record_id}", response_model=DeleteScreeningRecordResponse)
async def delete_screening_record(
    record_id: str,
    authenticated_user: str = Depends(get_current_user_id),
    delete_use_case: DeleteScreeningRecordUseCase = Depends(get_delete_screening_record_use_case),
):
    """Menghapus satu rekam riwayat skrining pasien (Kepatuhan UU PDP No. 27/2022)."""
    try:
        await delete_use_case.execute(record_id, authenticated_user)
        return DeleteScreeningRecordResponse(
            success=True,
            record_id=record_id,
            message="Rekam riwayat skrining berhasil dihapus.",
        )
    except ValueError as val_err:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(val_err)) from val_err


@router.post(
    "/{module_id}/explain",
    dependencies=[
        Depends(require_patient_consent),
        Depends(patient_rate_limit("screening_write", per_minute=30, per_hour=300)),
    ],
)
async def explain_screening_session(module_id: str, payload: EvaluateScreeningRequest):
    """Penjelasan awam hasil wawancara (ringkasan AI + tinjauan tiap jawaban); tidak menyimpan apa pun."""
    await engine.ensure_loaded_from_supabase(catalog_repo)
    try:
        result = engine.evaluate_screening(module_id, payload.answers)
        module = engine.get_module(module_id)
    except KeyError:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Modul skrining tidak ditemukan.")
    except ScreeningModuleUnavailable as exc:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=str(exc)) from exc
    except ScreeningAnswersError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail=str(exc)) from exc
    return await explain_screening_result(module, result, payload.answers)

from typing import Any

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse

from app.application.use_cases.check_system_readiness import (
    REQUIRED_SCHEMA_CHECKS,
    CheckSystemReadinessUseCase,
)
from app.core.config import Settings, get_settings
from app.presentation.dependencies import (
    get_check_system_readiness_use_case,
    get_supabase_client,
)

router = APIRouter(tags=["Health"])


@router.get("/health", status_code=status.HTTP_200_OK)
@router.head("/health", status_code=status.HTTP_200_OK)
async def check_health():
    settings = get_settings()
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
    }


@router.get("/ready", status_code=status.HTTP_200_OK)
async def check_readiness(
    settings: Settings = Depends(get_settings),
    supabase: Any = Depends(get_supabase_client),
    use_case: CheckSystemReadinessUseCase | None = Depends(get_check_system_readiness_use_case),
):
    """Check cloud credentials plus the live Supabase schema contract."""
    active_use_case = (
        use_case
        if isinstance(use_case, CheckSystemReadinessUseCase)
        else get_check_system_readiness_use_case()
    )
    evaluation = await active_use_case.execute(settings=settings, supabase=supabase)
    return JSONResponse(
        status_code=status.HTTP_200_OK if evaluation.is_ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=evaluation.payload,
    )

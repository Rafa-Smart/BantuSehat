from typing import Any

from typing import Optional

from fastapi import APIRouter, Depends, Header, status
from fastapi.responses import JSONResponse

from app.application.use_cases.check_system_readiness import (
    REQUIRED_SCHEMA_CHECKS as REQUIRED_SCHEMA_CHECKS,  # diekspor ulang; dipakai tes skema
    CheckSystemReadinessUseCase,
)
from app.core.config import Settings, get_settings
from app.presentation.cron_auth import cron_secret_matches
from app.presentation.dependencies import (
    get_check_system_readiness_use_case,
    get_supabase_client,
)

router = APIRouter(tags=["Health"])

PUBLIC_READINESS_KEYS = ("status", "service", "checks")


def public_readiness_view(payload: dict[str, Any]) -> dict[str, Any]:
    """Drop schema and record-count inventory from anonymous readiness responses."""
    return {key: payload[key] for key in PUBLIC_READINESS_KEYS if key in payload}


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
    x_cron_secret: Optional[str] = Header(default=None, alias="X-Cron-Secret"),
):
    """Check cloud credentials plus the live Supabase schema contract.

    Anonymous callers get the pass/fail status and per-service booleans. The
    schema and record-count inventory is returned only to operators who send
    the scheduler secret.
    """
    active_use_case = (
        use_case
        if isinstance(use_case, CheckSystemReadinessUseCase)
        else get_check_system_readiness_use_case()
    )
    evaluation = await active_use_case.execute(settings=settings, supabase=supabase)
    payload = evaluation.payload
    if not cron_secret_matches(x_cron_secret, settings.TELEGRAM_DISPATCH_SECRET):
        payload = public_readiness_view(payload)
    return JSONResponse(
        status_code=status.HTTP_200_OK if evaluation.is_ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=payload,
    )

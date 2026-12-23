"""Health composition: system readiness use case wired to the runtime probe callables."""

from app.application.use_cases.check_system_readiness import CheckSystemReadinessUseCase
from app.domain.services.ai_routing import PROVIDERS
from app.infrastructure.ai.ai_keys import get_ai_key_pool
from app.infrastructure.health import runtime_probes


def get_check_system_readiness_use_case() -> CheckSystemReadinessUseCase:
    # Probes are read from the module at call time (the use case is built per request).
    pool = get_ai_key_pool()
    return CheckSystemReadinessUseCase(
        ocr_probe=runtime_probes.is_ocr_runtime_ready,
        gemini_probe=runtime_probes.is_gemini_runtime_ready,
        gemini_keys=lambda: pool.active_secrets("gemini"),
        key_snapshot=lambda: pool.snapshot(PROVIDERS),
    )

"""Health composition: system readiness use case wired to the runtime probe callables."""

from app.application.use_cases.check_system_readiness import CheckSystemReadinessUseCase
from app.infrastructure.health import runtime_probes


def get_check_system_readiness_use_case() -> CheckSystemReadinessUseCase:
    # Probes are read from the module at call time (the use case is built per request).
    return CheckSystemReadinessUseCase(
        ocr_probe=runtime_probes.is_ocr_runtime_ready,
        gemini_probe=runtime_probes.is_gemini_runtime_ready,
    )

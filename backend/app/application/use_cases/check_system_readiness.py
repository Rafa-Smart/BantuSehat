import os
import shutil
import subprocess
from dataclasses import dataclass
from typing import Any, Awaitable, Callable
from urllib.parse import urlparse

import httpx

from app.core.supabase_credentials import is_service_key

REQUIRED_SCHEMA_CHECKS = frozenset(
    {
        "profiles",
        "patient_privacy_consents",
        "privacy_consent_service_permissions",
        "consultations",
        "triage_unknown_urgency",
        "triage_unknown_default",
        "triage_legacy_low_acuity_revoked",
        "consultation_messages",
        "consultation_interaction_metadata",
        "lab_records",
        "patient_reminders",
        "patient_adherence_logs",
        "patient_reminders_rls",
        "patient_adherence_logs_rls",
        "patient_reminders_owner_policy",
        "patient_adherence_logs_owner_policy",
        "skin_records",
        "wound_records",
        "soap_records",
        "medical_knowledge",
        "medicines",
        "healthcare_facilities",
        "pgvector",
        "medical_scans_bucket",
        "medical_rag_rpc",
        "medicine_search_rpc",
        "facility_search_rpc",
        "patient_rate_limit_rpc",
        "patient_rate_limit_pharmacy_bucket",
        "product_data_probe",
    }
)

PRODUCT_DATA_COUNT_KEYS = {
    "approved_rag_chunks": "RAG medis",
    "verified_medicine_count": "katalog obat",
    "verified_facility_count": "fasilitas resmi",
}


def _is_configured_secret(value: str) -> bool:
    normalized = value.strip().lower()
    return bool(normalized) and not any(
        marker in normalized
        for marker in ("...", "your-", "your_", "replace-me", "changeme", "placeholder")
    )


async def _is_gemini_runtime_ready(
    api_key: str,
    chat_model: str = "gemini-2.5-flash",
) -> bool:
    """Validate key and the model capabilities the app actually depends on."""
    if not _is_configured_secret(api_key):
        return False
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            page_token = None
            capabilities: dict[str, set[str]] = {}
            # ListModels is paginated; inspect all pages (bounded to avoid a stuck probe).
            for _ in range(5):
                params = {"pageSize": "1000"}
                if page_token:
                    params["pageToken"] = page_token
                response = await client.get(
                    "https://generativelanguage.googleapis.com/v1beta/models",
                    params=params,
                    headers={"x-goog-api-key": api_key},
                )
                response.raise_for_status()
                payload = response.json()
                models = payload.get("models") if isinstance(payload, dict) else None
                if not isinstance(models, list):
                    return False
                for model in models:
                    if isinstance(model, dict) and isinstance(model.get("name"), str):
                        name = model["name"].removeprefix("models/")
                        methods = model.get("supportedGenerationMethods", [])
                        capabilities[name] = set(methods) if isinstance(methods, list) else set()
                page_token = payload.get("nextPageToken")
                if not page_token:
                    break
            chat_candidates = dict.fromkeys(
                model.removeprefix("models/")
                for model in (chat_model, "gemini-2.5-flash", "gemini-2.0-flash", "gemini-flash-latest")
                if model.strip()
            )
            chat_ready = any("generateContent" in capabilities.get(model, set()) for model in chat_candidates)
            # The 768-dimension database and retrieval contract is pinned to gemini-embedding-001.
            embed_ready = "embedContent" in capabilities.get("gemini-embedding-001", set())
            return chat_ready and embed_ready
    except Exception:
        return False


def _is_configured_supabase_url(value: str, *, allow_local: bool) -> bool:
    try:
        parsed = urlparse(value.strip())
        host = (parsed.hostname or "").lower()
        if (
            allow_local
            and parsed.scheme == "http"
            and host in {"localhost", "127.0.0.1", "::1"}
            and parsed.port is not None
        ):
            return True
        return (
            parsed.scheme == "https"
            and bool(host)
            and host.endswith(".supabase.co")
            and host != "your-project-id.supabase.co"
            and parsed.username is None
            and parsed.password is None
            and parsed.port in (None, 443)
        )
    except ValueError:
        return False


def _is_ocr_runtime_ready() -> bool:
    """Confirm installed OCR executables and the configured language data."""
    if any(shutil.which(command) is None for command in ("tesseract", "pdfinfo", "pdftoppm", "markitdown")):
        return False
    child_env = {
        "PATH": os.environ.get("PATH", ""),
        "LANG": os.environ.get("LANG", "C.UTF-8"),
        "LC_ALL": os.environ.get("LC_ALL", "C.UTF-8"),
    }
    try:
        result = subprocess.run(
            ["tesseract", "--list-langs"],
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=child_env,
            timeout=5,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired):
        return False
    if result.returncode != 0:
        return False
    available = set(result.stdout.decode("utf-8", errors="replace").splitlines()[1:])
    configured = os.environ.get("TESSERACT_LANGUAGES", "ind+eng").split("+")
    return bool(configured) and all(language in available for language in configured)


@dataclass(frozen=True)
class ReadinessEvaluation:
    """Structured readiness probe outcome returned to the health HTTP adapter."""

    is_ready: bool
    payload: dict[str, Any]


class CheckSystemReadinessUseCase:
    """Evaluate database schema, AI capabilities, OCR runtime, and product data readiness."""

    def __init__(
        self,
        ocr_probe: Callable[[], bool] | None = None,
        gemini_probe: Callable[[str, str], Awaitable[bool]] | None = None,
    ) -> None:
        self._ocr_probe = ocr_probe
        self._gemini_probe = gemini_probe

    async def execute(self, *, settings: Any, supabase: Any) -> ReadinessEvaluation:
        """Run read-only readiness probes without leaking secret values."""
        configured = (
            _is_configured_supabase_url(
                settings.SUPABASE_URL,
                allow_local=settings.ENVIRONMENT.strip().lower() != "production",
            )
            and is_service_key(settings.SUPABASE_SERVICE_ROLE_KEY)
        )
        raw_probe = await self._run_supabase_probe(configured=configured, supabase=supabase)
        schema_checks = {
            name: isinstance(raw_probe, dict) and raw_probe.get(name) is True
            for name in REQUIRED_SCHEMA_CHECKS
        }
        data_counts, data_status, data_message = self._evaluate_product_data(raw_probe)
        schema_ready = REQUIRED_SCHEMA_CHECKS.issubset(schema_checks) and all(
            schema_checks[name] for name in REQUIRED_SCHEMA_CHECKS
        )

        gemini_probe = self._gemini_probe or _is_gemini_runtime_ready
        ocr_probe = self._ocr_probe or _is_ocr_runtime_ready
        gemini_key_configured = _is_configured_secret(settings.GEMINI_API_KEY)
        checks = {
            "supabase": configured and bool(getattr(supabase, "is_configured", False)) and isinstance(raw_probe, dict),
            "schema": schema_ready,
            "gemini": gemini_key_configured
            and await gemini_probe(
                settings.GEMINI_API_KEY,
                getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
            ),
            "ocr": ocr_probe(),
        }
        ready = all(checks.values())
        payload = {
            "status": "ready" if ready else "not_ready",
            "service": settings.PROJECT_NAME,
            "environment": settings.ENVIRONMENT,
            "checks": checks,
            "schema_checks": schema_checks,
            "data_readiness": {
                "status": data_status,
                "eligible_record_counts": data_counts,
                "message": data_message,
            },
            "check_type": "supabase_live_gemini_capabilities_ocr_runtime_and_product_data_inventory",
        }
        return ReadinessEvaluation(is_ready=ready, payload=payload)

    @staticmethod
    async def _run_supabase_probe(*, configured: bool, supabase: Any) -> dict[str, Any] | None:
        if not (configured and getattr(supabase, "is_configured", False)):
            return None
        try:
            result = await supabase.rpc("healty_readiness_check", {})
            return result if isinstance(result, dict) else None
        except Exception:
            # Do not expose provider errors, URLs, or credentials on public readiness.
            return None

    @staticmethod
    def _evaluate_product_data(
        raw_probe: dict[str, Any] | None,
    ) -> tuple[dict[str, int | None], str, str]:
        data_counts = {
            key: (
                raw_probe.get(key)
                if isinstance(raw_probe, dict)
                and type(raw_probe.get(key)) is int
                and raw_probe[key] >= 0
                else None
            )
            for key in PRODUCT_DATA_COUNT_KEYS
        }
        if any(count is None for count in data_counts.values()):
            return (
                data_counts,
                "unknown",
                "Inventaris data belum dapat dipastikan; probe data produk belum tersedia.",
            )
        if any(count == 0 for count in data_counts.values()):
            missing_catalogs = [
                PRODUCT_DATA_COUNT_KEYS[key]
                for key, count in data_counts.items()
                if count == 0
            ]
            return (
                data_counts,
                "incomplete",
                "Belum ada data terverifikasi untuk: " + ", ".join(missing_catalogs) + ".",
            )
        return (
            data_counts,
            "records_present",
            (
                "Data terverifikasi tersedia. Jumlah ini tidak membuktikan kelengkapan "
                "wilayah/korpus atau akurasi klinis."
            ),
        )

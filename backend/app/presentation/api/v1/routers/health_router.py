from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from urllib.parse import urlparse
import os
import shutil
import subprocess
import httpx
from app.core.config import get_settings
from app.core.config import Settings
from app.core.supabase_credentials import is_service_key
from app.infrastructure.database.supabase_client import SupabaseClient
from app.presentation.dependencies import get_supabase_client

router = APIRouter(tags=["Health"])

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
            capabilities = {}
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
            # The 768-dimension database and retrieval contract is currently
            # pinned to this model in GeminiClinicalService and the RAG RPC.
            embed_ready = "embedContent" in capabilities.get("gemini-embedding-001", set())
            return chat_ready and embed_ready
    except Exception:
        return False


def _is_configured_supabase_url(value: str, *, allow_local: bool) -> bool:
    try:
        parsed = urlparse(value.strip())
        host = (parsed.hostname or "").lower()
        if (allow_local and parsed.scheme == "http"
                and host in {"localhost", "127.0.0.1", "::1"}
                and parsed.port is not None):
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
    if any(shutil.which(command) is None for command in ("tesseract", "pdfinfo", "pdftoppm")):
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

@router.get("/health", status_code=status.HTTP_200_OK)
@router.head("/health", status_code=status.HTTP_200_OK)
async def check_health():
    settings = get_settings()
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT
    }


@router.get("/ready", status_code=status.HTTP_200_OK)
async def check_readiness(
    settings: Settings = Depends(get_settings),
    supabase: SupabaseClient = Depends(get_supabase_client),
):
    """Check cloud credentials plus the live Supabase schema contract.

    The probe is read-only and service-role-only. Keep /health as liveness.
    """
    configured = (
        _is_configured_supabase_url(
            settings.SUPABASE_URL,
            allow_local=settings.ENVIRONMENT.strip().lower() != "production",
        )
        and is_service_key(settings.SUPABASE_SERVICE_ROLE_KEY)
    )
    raw_probe = None
    if configured and supabase.is_configured:
        try:
            result = await supabase.rpc("healty_readiness_check", {})
            if isinstance(result, dict):
                raw_probe = result
        except Exception:
            # Do not expose provider errors, URLs, or credentials on public readiness.
            raw_probe = None
    schema_checks = {
        name: isinstance(raw_probe, dict) and raw_probe.get(name) is True
        for name in REQUIRED_SCHEMA_CHECKS
    }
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
        data_status = "unknown"
        data_message = "Inventaris data belum dapat dipastikan; probe data produk belum tersedia."
    elif any(count == 0 for count in data_counts.values()):
        data_status = "incomplete"
        missing_catalogs = [
            PRODUCT_DATA_COUNT_KEYS[key]
            for key, count in data_counts.items()
            if count == 0
        ]
        data_message = "Belum ada data terverifikasi untuk: " + ", ".join(missing_catalogs) + "."
    else:
        data_status = "records_present"
        data_message = (
            "Data terverifikasi tersedia. Jumlah ini tidak membuktikan kelengkapan "
            "wilayah/korpus atau akurasi klinis."
        )
    schema_ready = REQUIRED_SCHEMA_CHECKS.issubset(schema_checks) and all(
        schema_checks[name] for name in REQUIRED_SCHEMA_CHECKS
    )
    gemini_key_configured = _is_configured_secret(settings.GEMINI_API_KEY)
    checks = {
        "supabase": configured and supabase.is_configured and isinstance(raw_probe, dict),
        "schema": schema_ready,
        "gemini": gemini_key_configured
        and await _is_gemini_runtime_ready(
            settings.GEMINI_API_KEY,
            getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash"),
        ),
        "ocr": _is_ocr_runtime_ready(),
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
    return JSONResponse(
        status_code=status.HTTP_200_OK if ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content=payload,
    )

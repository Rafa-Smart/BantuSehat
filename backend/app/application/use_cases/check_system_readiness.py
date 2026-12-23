from dataclasses import dataclass
from typing import Any, Awaitable, Callable
from urllib.parse import urlparse

from app.core.supabase_credentials import is_allowed_supabase_target, is_service_key
from app.core.secret_values import is_configured_secret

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


def _is_configured_supabase_url(value: str, *, allow_local: bool, service_key: str = "") -> bool:
    # Supabase lokal docker compose (gateway internal) hanya bersama kunci dev lokal.
    if allow_local and is_allowed_supabase_target(value, service_key):
        return True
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


@dataclass(frozen=True)
class ReadinessEvaluation:
    """Structured readiness probe outcome returned to the health HTTP adapter."""

    is_ready: bool
    payload: dict[str, Any]


class CheckSystemReadinessUseCase:
    """Evaluate database schema, AI capabilities, OCR runtime, and product data readiness."""

    def __init__(
        self,
        ocr_probe: Callable[[], bool],
        gemini_probe: Callable[[str, str], Awaitable[bool]],
        gemini_keys: Callable[[], list[str]] | None = None,
        key_snapshot: Callable[[], dict[str, dict[str, int]]] | None = None,
    ) -> None:
        self._ocr_probe = ocr_probe
        self._gemini_probe = gemini_probe
        # Opsional: kunci Gemini tambahan dari tabel rotasi, dan hitungan kunci per penyedia (tanpa isi kunci).
        self._gemini_keys = gemini_keys
        self._key_snapshot = key_snapshot

    async def _gemini_ready(self, settings: Any) -> bool:
        """Siap bila SALAH SATU kunci (env atau tabel) lolos probe; maksimal 3 kunci dicoba."""
        candidates = [settings.GEMINI_API_KEY, *(self._gemini_keys() if self._gemini_keys else [])]
        keys = [k for k in dict.fromkeys(candidates) if is_configured_secret(k)]
        model = getattr(settings, "GEMINI_MODEL", "gemini-2.5-flash")
        for key in keys[:3]:
            if await self._gemini_probe(key, model):
                return True
        return False

    async def execute(self, *, settings: Any, supabase: Any) -> ReadinessEvaluation:
        """Run read-only readiness probes without leaking secret values."""
        configured = (
            _is_configured_supabase_url(
                settings.SUPABASE_URL,
                allow_local=settings.ENVIRONMENT.strip().lower() != "production",
                service_key=settings.SUPABASE_SERVICE_ROLE_KEY,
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

        ocr_probe = self._ocr_probe
        checks = {
            "supabase": configured and bool(getattr(supabase, "is_configured", False)) and isinstance(raw_probe, dict),
            "schema": schema_ready,
            "gemini": await self._gemini_ready(settings),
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
        if self._key_snapshot is not None:
            payload["ai_keys"] = self._key_snapshot()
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

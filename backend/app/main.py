import asyncio
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from app.core.config import get_settings
from app.presentation.api.v1.routers.health_router import router as health_router
from app.presentation.api.v1.routers.triage_router import router as triage_router
from app.presentation.api.v1.routers.pharmacy_router import router as pharmacy_router
from app.presentation.api.v1.routers.lab_router import router as lab_router
from app.presentation.api.v1.routers.skin_router import router as skin_router
from app.presentation.api.v1.routers.wound_router import router as wound_router
from app.presentation.api.v1.routers.radar_router import router as radar_router
from app.presentation.api.v1.routers.soap import router as soap_router
from app.presentation.api.v1.routers.soap_delete_router import router as soap_delete_router
from app.presentation.api.v1.routers.patient_account_router import router as patient_account_router
from app.presentation.api.v1.routers.privacy_router import router as privacy_router
from app.presentation.api.v1.routers.reminder_router import router as reminder_router
from app.presentation.api.v1.routers.screening_router import router as screening_router
from app.presentation.api.v1.routers.measurement_router import router as measurement_router
from app.presentation.api.v1.routers.telegram_router import router as telegram_router
from app.presentation.api.v1.routers.sos_router import router as sos_router
from app.presentation.api.v1.routers.web_notifications_router import router as web_notifications_router
from app.presentation.api.v1.routers.account_profile_router import router as account_profile_router
from app.presentation.api.v1.routers.community_router import router as community_router
from app.presentation.api.v1.routers.session_router import router as session_router
from app.presentation.api.v1.upload_validation import MAX_MEDICAL_REQUEST_BODY_BYTES
from app.presentation.request_body_limit import RequestBodyLimitMiddleware
from app.composition.telegram_startup import verify_telegram_bot_on_startup
from app.composition.reminder_scheduler import run_reminder_scheduler
from app.composition.core import close_shared_http_clients, install_scan_summary_ai
from app.presentation.server_timing import ServerTimingMiddleware

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Audit konfigurasi bot tanpa mencatat atau mengekspos token rahasia."""
    await verify_telegram_bot_on_startup(settings)
    install_scan_summary_ai()
    scheduler = (
        asyncio.create_task(run_reminder_scheduler())
        if (settings.TELEGRAM_BOT_TOKEN or "").strip() else None
    )
    yield
    if scheduler is not None:
        scheduler.cancel()
        await asyncio.gather(scheduler, return_exceptions=True)
    await close_shared_http_clients()


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API Terpadu MediCore AI — 100% Clean Architecture & Ponytail (FastAPI, pgvector, BPOM & Kemenkes RAG)",
    docs_url="/docs" if settings.API_DOCS_ENABLED else None,
    redoc_url="/redoc" if settings.API_DOCS_ENABLED else None,
    openapi_url="/openapi.json" if settings.API_DOCS_ENABLED else None,
    lifespan=lifespan,
)

# Bound request bodies before FastAPI parses them. Upload routes get their own
# limits; every other route gets a default that still fits normal JSON traffic.
MEDICAL_UPLOAD_PATHS = frozenset({
    "/api/v1/lab/upload-doc",
    "/api/v1/skin/analyze",
    "/api/v1/wound/analyze",
})
COMMUNITY_UPLOAD_PATHS = frozenset({"/api/v1/community/doctor/proof"})
COMMUNITY_UPLOAD_PREFIXES = ("/api/v1/community/posts/",)
DEFAULT_REQUEST_BODY_BYTES = 4 * 1024 * 1024

app.add_middleware(
    RequestBodyLimitMiddleware,
    max_body_bytes=DEFAULT_REQUEST_BODY_BYTES,
    match_all=True,
    exempt_paths=MEDICAL_UPLOAD_PATHS | COMMUNITY_UPLOAD_PATHS,
    exempt_prefixes=COMMUNITY_UPLOAD_PREFIXES,
)
app.add_middleware(
    RequestBodyLimitMiddleware,
    max_body_bytes=MAX_MEDICAL_REQUEST_BODY_BYTES,
    paths=MEDICAL_UPLOAD_PATHS,
)
app.add_middleware(
    RequestBodyLimitMiddleware,
    max_body_bytes=6 * 1024 * 1024,
    paths=COMMUNITY_UPLOAD_PATHS,
    prefixes=COMMUNITY_UPLOAD_PREFIXES,
)

# JSON besar (riwayat, modul skrining) dikompresi; text/event-stream (chat) dikecualikan Starlette.
app.add_middleware(GZipMiddleware, minimum_size=1024)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "Accept"],
    expose_headers=["Server-Timing"],
)

# Paling luar: durasi mencakup seluruh stack.
app.add_middleware(ServerTimingMiddleware)

# Mount API Routers
app.include_router(health_router)
app.include_router(health_router, prefix="/api/v1")
app.include_router(triage_router, prefix="/api/v1")
app.include_router(pharmacy_router, prefix="/api/v1")
app.include_router(lab_router, prefix="/api/v1")
app.include_router(skin_router, prefix="/api/v1")
app.include_router(wound_router, prefix="/api/v1")
app.include_router(radar_router, prefix="/api/v1")
app.include_router(soap_router, prefix="/api/v1")
app.include_router(patient_account_router, prefix="/api/v1")
app.include_router(privacy_router, prefix="/api/v1")
app.include_router(reminder_router, prefix="/api/v1")
app.include_router(screening_router, prefix="/api/v1")
app.include_router(measurement_router, prefix="/api/v1")
app.include_router(telegram_router, prefix="/api/v1")
app.include_router(sos_router, prefix="/api/v1")
app.include_router(web_notifications_router, prefix="/api/v1")
app.include_router(account_profile_router, prefix="/api/v1")
app.include_router(community_router, prefix="/api/v1")
app.include_router(session_router, prefix="/api/v1")
app.include_router(soap_delete_router, prefix="/api/v1")


@app.get("/api/v1", tags=["Root"])
@app.get("/api/v1/", tags=["Root"])
@app.head("/api/v1", tags=["Root"])
@app.head("/api/v1/", tags=["Root"])
async def root_v1():
    return {
        "status": "healthy",
        "service": settings.PROJECT_NAME,
        "version": settings.VERSION,
        "environment": settings.ENVIRONMENT,
        "health": "/api/v1/health",
        "ready": "/api/v1/ready",
        "docs": "/docs",
    }




if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.BACKEND_HOST, port=settings.BACKEND_PORT, reload=True)

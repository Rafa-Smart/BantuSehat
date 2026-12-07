import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.core.config import get_settings
from app.presentation.api.v1.routers.health_router import router as health_router
from app.presentation.api.v1.routers.triage_router import router as triage_router
from app.presentation.api.v1.routers.pharmacy_router import router as pharmacy_router
from app.presentation.api.v1.routers.lab_router import router as lab_router
from app.presentation.api.v1.routers.skin_router import router as skin_router
from app.presentation.api.v1.routers.wound_router import router as wound_router
from app.presentation.api.v1.routers.radar_router import router as radar_router
from app.presentation.api.v1.routers.soap_router import router as soap_router
from app.presentation.api.v1.routers.patient_account_router import router as patient_account_router
from app.presentation.api.v1.routers.privacy_router import router as privacy_router
from app.presentation.api.v1.routers.reminder_router import router as reminder_router
from app.presentation.api.v1.routers.handshake_router import router as handshake_router
from app.presentation.api.v1.routers.screening_router import router as screening_router
from app.presentation.api.v1.routers.measurement_router import router as measurement_router
from app.presentation.api.v1.routers.telegram_router import router as telegram_router
from app.presentation.api.v1.routers.sos_router import router as sos_router
from app.presentation.api.v1.routers.web_notifications_router import router as web_notifications_router
from app.presentation.api.v1.routers.account_profile_router import router as account_profile_router
from app.presentation.api.v1.routers.community_router import router as community_router
from app.presentation.api.v1.upload_validation import MAX_MEDICAL_REQUEST_BODY_BYTES
from app.presentation.request_body_limit import RequestBodyLimitMiddleware
from app.infrastructure.notifications.telegram_bot_client import TelegramBotClient

settings = get_settings()
logger = logging.getLogger("healty.startup")


@asynccontextmanager
async def lifespan(_: FastAPI):
    """Audit konfigurasi bot tanpa mencatat atau mengekspos token rahasia."""
    token = (settings.TELEGRAM_BOT_TOKEN or "").strip()
    expected_username = (settings.TELEGRAM_BOT_USERNAME or "BantuSehatBot").lstrip("@")
    if not token:
        logger.warning("Telegram bot startup check: token_not_configured")
    else:
        identity = await TelegramBotClient(token, timeout_seconds=5.0).get_identity()
        if not identity.get("ok"):
            logger.error(
                "Telegram bot startup check failed: code=%s expected=@%s",
                identity.get("error_code") or "unknown",
                expected_username,
            )
        else:
            actual_username = str(identity.get("username") or "").lstrip("@")
            if actual_username.casefold() != expected_username.casefold():
                logger.error(
                    "Telegram bot startup check mismatch: expected=@%s actual=@%s",
                    expected_username,
                    actual_username or "unknown",
                )
            else:
                logger.info("Telegram bot startup check passed: @%s", actual_username)
                if settings.TELEGRAM_WEBHOOK_SECRET_TOKEN:
                    registered = await TelegramBotClient(token, timeout_seconds=8.0).set_webhook(
                        settings.TELEGRAM_WEBHOOK_PUBLIC_URL,
                        settings.TELEGRAM_WEBHOOK_SECRET_TOKEN,
                    )
                    logger.info("Telegram webhook registration: %s", "ok" if registered else "failed")
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API Terpadu MediCore AI — 100% Clean Architecture & Ponytail (FastAPI, pgvector, BPOM & Kemenkes RAG)",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# Bound medical multipart requests before FastAPI parses/spools UploadFile bodies.
app.add_middleware(
    RequestBodyLimitMiddleware,
    max_body_bytes=MAX_MEDICAL_REQUEST_BODY_BYTES,
    paths={
        "/api/v1/lab/upload-doc",
        "/api/v1/skin/analyze",
        "/api/v1/wound/analyze",
    },
)
app.add_middleware(
    RequestBodyLimitMiddleware,
    max_body_bytes=6 * 1024 * 1024,
    paths={"/api/v1/community/doctor/proof"},
    prefixes={"/api/v1/community/posts/"},
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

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
app.include_router(handshake_router, prefix="/api/v1")
app.include_router(screening_router, prefix="/api/v1")
app.include_router(measurement_router, prefix="/api/v1")
app.include_router(telegram_router, prefix="/api/v1")
app.include_router(sos_router, prefix="/api/v1")
app.include_router(web_notifications_router, prefix="/api/v1")
app.include_router(account_profile_router, prefix="/api/v1")
app.include_router(community_router, prefix="/api/v1")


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

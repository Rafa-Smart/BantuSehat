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

settings = get_settings()

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API Terpadu MediCore AI — 100% Clean Architecture & Ponytail (FastAPI, pgvector, BPOM & Kemenkes RAG)",
    docs_url="/docs",
    redoc_url="/redoc"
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



if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host=settings.BACKEND_HOST, port=settings.BACKEND_PORT, reload=True)

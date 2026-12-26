from fastapi import APIRouter

from app.presentation.api.v1.routers.soap import bundles, edit, evidence, groups, history, session, sharing

router = APIRouter(prefix="/soap", tags=["SOAP & RME Permenkes No. 24/2022"])

# Declaration order of the original single router: it determines route matching.
router.include_router(session.router)
router.include_router(sharing.router)
router.include_router(bundles.router)
router.include_router(groups.router)
router.include_router(edit.router)
router.include_router(history.doctor_router)
router.include_router(evidence.router)
router.include_router(history.router)

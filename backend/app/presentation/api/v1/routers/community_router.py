"""Public community and role-checked doctor/admin endpoints."""

from fastapi import APIRouter

from .community.dm_router import router as dm_router
from .community.doctor_admin_router import router as doctor_admin_router
from .community.posts_router import router as posts_router
from .community.social_router import router as social_router

router = APIRouter(prefix="/community", tags=["Community and Consultations"])
router.include_router(posts_router)
router.include_router(social_router)
router.include_router(dm_router)
router.include_router(doctor_admin_router)

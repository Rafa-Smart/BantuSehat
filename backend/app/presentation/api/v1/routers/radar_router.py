from fastapi import APIRouter, Depends, Query, status, HTTPException
from app.application.dtos.radar_dtos import RadarQueryInput, GeocodeInput
from app.application.use_cases.find_nearby_facilities import FindNearbyFacilitiesUseCase
from app.application.use_cases.geocode_address import GeocodeAddressUseCase
from app.presentation.api.v1.schemas.radar_schemas import (
    RadarNearbyRequest, RadarNearbyResponse, GeocodeResponse,
    HealthcareFacilityResponse, PharmacyProductLinkResponse
)
from app.presentation.dependencies import (
    get_find_nearby_facilities_use_case, get_geocode_address_use_case
)
from app.core.errors import ThirdPartyServiceError
from app.presentation.patient_security import get_current_user_id
from app.presentation.rate_limiting import patient_rate_limit
from app.presentation.patient_consent_security import require_patient_consent

router = APIRouter(prefix="/radar", tags=["Radar Faskes & Apotek"])

@router.post(
    "/nearby", response_model=RadarNearbyResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("radar_nearby", per_minute=20, per_hour=100))],
)
async def find_nearby_facilities(
    req: RadarNearbyRequest,
    authenticated_user: str = Depends(get_current_user_id),
    use_case: FindNearbyFacilitiesUseCase = Depends(get_find_nearby_facilities_use_case)
):
    inp = RadarQueryInput(
        latitude=req.latitude, longitude=req.longitude, radius_km=req.radius_km,
        facility_type=req.facility_type, medicine_keywords=req.medicine_keywords,
        only_open_24h=req.only_open_24h, only_emergency=req.only_emergency,
        name_query=req.name_query,
    )
    try:
        res = await use_case.execute(inp)
    except ThirdPartyServiceError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Pencarian fasilitas sementara tidak tersedia. Coba lagi nanti.",
        ) from exc
    return RadarNearbyResponse(
        user_latitude=res.user_latitude, user_longitude=res.user_longitude,
        radius_km=res.radius_km, total_found=res.total_found,
        facilities=[HealthcareFacilityResponse(**vars(f)) for f in res.facilities],
        emergency_facility=HealthcareFacilityResponse(**vars(res.emergency_facility)) if res.emergency_facility else None,
        recommended_medicines=[PharmacyProductLinkResponse(**vars(m)) for m in res.recommended_medicines],
        data_warnings=res.data_warnings,
    )

@router.get(
    "/geocode", response_model=GeocodeResponse, status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_patient_consent), Depends(patient_rate_limit("radar_geocode", per_minute=20, per_hour=100))],
)
async def geocode_city_or_address(
    q: str = Query(..., min_length=2, max_length=120, description="Nama kota atau alamat manual"),
    authenticated_user: str = Depends(get_current_user_id),
    use_case: GeocodeAddressUseCase = Depends(get_geocode_address_use_case)
):
    try:
        res = await use_case.execute(GeocodeInput(query=q))
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return GeocodeResponse(latitude=res.latitude, longitude=res.longitude, display_name=res.display_name)

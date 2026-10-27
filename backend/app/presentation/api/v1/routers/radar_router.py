from fastapi import APIRouter, Depends, Query, status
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

router = APIRouter(prefix="/radar", tags=["Radar Faskes & Apotek"])

@router.post("/nearby", response_model=RadarNearbyResponse, status_code=status.HTTP_200_OK)
async def find_nearby_facilities(
    req: RadarNearbyRequest,
    use_case: FindNearbyFacilitiesUseCase = Depends(get_find_nearby_facilities_use_case)
):
    inp = RadarQueryInput(
        latitude=req.latitude, longitude=req.longitude, radius_km=req.radius_km,
        facility_type=req.facility_type, medicine_keywords=req.medicine_keywords,
        only_open_24h=req.only_open_24h, only_emergency=req.only_emergency
    )
    res = await use_case.execute(inp)
    return RadarNearbyResponse(
        user_latitude=res.user_latitude, user_longitude=res.user_longitude,
        radius_km=res.radius_km, total_found=res.total_found,
        facilities=[HealthcareFacilityResponse(**vars(f)) for f in res.facilities],
        emergency_facility=HealthcareFacilityResponse(**vars(res.emergency_facility)) if res.emergency_facility else None,
        recommended_medicines=[PharmacyProductLinkResponse(**vars(m)) for m in res.recommended_medicines]
    )

@router.get("/geocode", response_model=GeocodeResponse, status_code=status.HTTP_200_OK)
async def geocode_city_or_address(
    q: str = Query(..., min_length=2, description="Nama kota atau alamat manual"),
    use_case: GeocodeAddressUseCase = Depends(get_geocode_address_use_case)
):
    res = await use_case.execute(GeocodeInput(query=q))
    return GeocodeResponse(latitude=res.latitude, longitude=res.longitude, display_name=res.display_name)

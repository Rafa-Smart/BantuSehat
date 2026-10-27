from app.domain.repositories.base_facility_repository import BaseGeocodingGateway
from app.application.dtos.radar_dtos import GeocodeInput, GeocodeOutput

class GeocodeAddressUseCase:
    """
    Use Case untuk mengubah teks nama kota/alamat manual menjadi koordinat GPS (lat, lon).
    Mendukung pasien tanpa sensor GPS atau yang mematikan izin lokasi.
    """

    def __init__(self, geocoding_gateway: BaseGeocodingGateway):
        self.geocoding_gateway = geocoding_gateway

    async def execute(self, inp: GeocodeInput) -> GeocodeOutput:
        res = await self.geocoding_gateway.geocode(inp.query)
        if res:
            lat, lon, display_name = res
            return GeocodeOutput(latitude=lat, longitude=lon, display_name=display_name)
        
        # Default koordinat ibukota Jakarta jika tidak dikenali sama sekali
        return GeocodeOutput(
            latitude=-6.2088,
            longitude=106.8456,
            display_name=f"{inp.query} (Estimasi Pusat Jakarta)"
        )

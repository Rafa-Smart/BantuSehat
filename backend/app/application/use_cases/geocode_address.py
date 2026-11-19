import math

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
            if (isinstance(lat, bool) or not isinstance(lat, (int, float))
                    or not math.isfinite(float(lat)) or not -90 <= lat <= 90
                    or isinstance(lon, bool) or not isinstance(lon, (int, float))
                    or not math.isfinite(float(lon)) or not -180 <= lon <= 180
                    or not isinstance(display_name, str) or not display_name.strip()):
                raise ValueError("Sumber geocoding mengembalikan lokasi yang tidak valid.")
            return GeocodeOutput(latitude=lat, longitude=lon, display_name=display_name)
        
        raise ValueError("Alamat tidak ditemukan. Periksa ejaan atau pilih hasil lokasi yang sesuai.")

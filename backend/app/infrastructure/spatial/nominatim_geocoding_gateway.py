import httpx
import logging
from typing import Optional, Tuple
from app.domain.repositories.base_facility_repository import BaseGeocodingGateway

logger = logging.getLogger("healty.nominatim")

NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"

# Fallback koordinat kota-kota besar Indonesia jika jaringan terputus
KNOWN_CITY_COORDINATES = {
    "jakarta": (-6.2088, 106.8456, "DKI Jakarta, Indonesia"),
    "jakarta pusat": (-6.1865, 106.8341, "Jakarta Pusat, DKI Jakarta, Indonesia"),
    "jakarta selatan": (-6.2615, 106.8106, "Jakarta Selatan, DKI Jakarta, Indonesia"),
    "jakarta timur": (-6.2250, 106.9004, "Jakarta Timur, DKI Jakarta, Indonesia"),
    "jakarta barat": (-6.1683, 106.7589, "Jakarta Barat, DKI Jakarta, Indonesia"),
    "jakarta utara": (-6.1214, 106.7741, "Jakarta Utara, DKI Jakarta, Indonesia"),
    "bandung": (-6.9175, 107.6191, "Kota Bandung, Jawa Barat, Indonesia"),
    "surabaya": (-7.2575, 112.7521, "Kota Surabaya, Jawa Timur, Indonesia"),
    "yogyakarta": (-7.7956, 110.3695, "Kota Yogyakarta, DI Yogyakarta, Indonesia"),
    "semarang": (-6.9667, 110.4167, "Kota Semarang, Jawa Tengah, Indonesia"),
    "medan": (3.5952, 98.6722, "Kota Medan, Sumatera Utara, Indonesia"),
    "makassar": (-5.1477, 119.4327, "Kota Makassar, Sulawesi Selatan, Indonesia"),
    "denpasar": (-8.6705, 115.2126, "Kota Denpasar, Bali, Indonesia"),
    "palembang": (-2.9761, 104.7754, "Kota Palembang, Sumatera Selatan, Indonesia"),
    "malang": (-7.9666, 112.6326, "Kota Malang, Jawa Timur, Indonesia")
}

class NominatimGeocodingGateway(BaseGeocodingGateway):
    """
    Gateway Geocoding Nominatim OpenStreetMap untuk mengonversi alamat/kota menjadi koordinat GPS.
    """

    def __init__(self, timeout_seconds: float = 8.0):
        self.timeout_seconds = timeout_seconds

    async def geocode(self, query: str) -> Optional[Tuple[float, float, str]]:
        clean_q = query.strip()
        if not clean_q:
            return None

        # 1. Coba pencarian live ke Nominatim OpenStreetMap
        try:
            params = {
                "q": clean_q,
                "format": "json",
                "limit": 1,
                "countrycodes": "id"
            }
            headers = {"User-Agent": "HealtyApp/1.0 (contact: medical-radar@healty.id)"}
            async with httpx.AsyncClient(timeout=self.timeout_seconds) as client:
                resp = await client.get(NOMINATIM_URL, params=params, headers=headers)
                if resp.status_code == 200:
                    results = resp.json()
                    if results and len(results) > 0:
                        top = results[0]
                        lat = float(top["lat"])
                        lon = float(top["lon"])
                        display_name = top.get("display_name", clean_q)
                        return lat, lon, display_name
        except Exception as e:
            logger.warning(f"Gagal query live Nominatim: {str(e)}. Memeriksa kamus kota terkenal...")

        # 2. Cek kamus kota terkenal Indonesia
        q_lower = clean_q.lower()
        for city_key, coords in KNOWN_CITY_COORDINATES.items():
            if city_key in q_lower:
                return coords

        return None

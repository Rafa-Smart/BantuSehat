import math
from typing import Tuple


EARTH_RADIUS_KM = 6371.0


class HaversineCalculator:
    """Pure geospatial calculations shared by domain and application layers."""

    @staticmethod
    def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        phi1, phi2 = math.radians(lat1), math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)
        a = (math.sin(delta_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2)
             * math.sin(delta_lambda / 2) ** 2)
        # Floating-point rounding can move the theoretically bounded value
        # just outside [0, 1], which would make sqrt(1-a) fail at edge cases.
        a = min(1.0, max(0.0, a))
        return round(EARTH_RADIUS_KM * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)

    @staticmethod
    def calculate_bounding_box(lat: float, lon: float, radius_km: float) -> Tuple[float, float, float, float]:
        lat_delta = radius_km / 111.0
        cos_lat = math.cos(math.radians(lat))
        lon_delta = radius_km / (111.0 * abs(cos_lat)) if cos_lat else lat_delta
        return (round(lat - lat_delta, 6), round(lat + lat_delta, 6),
                round(lon - lon_delta, 6), round(lon + lon_delta, 6))

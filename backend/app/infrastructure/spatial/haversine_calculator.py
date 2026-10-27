import math
from typing import Tuple

EARTH_RADIUS_KM = 6371.0  # Jari-jari rata-rata bumi dalam kilometer

class HaversineCalculator:
    """
    Kalkulator Jarak Geodesik & Estimasi Waktu Tempuh Pure Python
    Berjalan dalam mikrodetik (<1 mikrodetik per komputasi) tanpa dependensi eksternal.
    """

    @staticmethod
    def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
        """
        Menghitung jarak lurus geodesik (lingkaran besar) antara dua titik koordinat GPS dalam kilometer.
        """
        phi1 = math.radians(lat1)
        phi2 = math.radians(lat2)
        delta_phi = math.radians(lat2 - lat1)
        delta_lambda = math.radians(lon2 - lon1)

        a = (
            math.sin(delta_phi / 2.0) ** 2
            + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2.0) ** 2
        )
        c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
        distance = EARTH_RADIUS_KM * c
        return round(distance, 2)

    @staticmethod
    def estimate_travel_duration(distance_km: float, average_speed_kmh: float = 30.0) -> int:
        """
        Mengestimasi waktu tempuh perjalanan dalam menit berdasarkan kecepatan rata-rata perkotaan.
        Default kecepatan: 30 km/jam (realistis untuk sepeda motor / ambulans di jalanan Indonesia).
        """
        if distance_km <= 0.0:
            return 0
        hours = distance_km / average_speed_kmh
        minutes = int(math.ceil(hours * 60.0))
        return max(1, minutes)

    @staticmethod
    def calculate_bounding_box(lat: float, lon: float, radius_km: float) -> Tuple[float, float, float, float]:
        """
        Menghasilkan bounding box (min_lat, max_lat, min_lon, max_lon)
        untuk pre-filter query SQL spasial berkecepatan tinggi sebelum perhitungan presisi Haversine.
        """
        # 1 derajat latitude ~ 111.0 km
        lat_delta = radius_km / 111.0
        # 1 derajat longitude ~ 111.0 * cos(lat) km
        cos_lat = math.cos(math.radians(lat))
        if cos_lat == 0:
            lon_delta = radius_km / 111.0
        else:
            lon_delta = radius_km / (111.0 * abs(cos_lat))

        min_lat = round(lat - lat_delta, 6)
        max_lat = round(lat + lat_delta, 6)
        min_lon = round(lon - lon_delta, 6)
        max_lon = round(lon + lon_delta, 6)

        return min_lat, max_lat, min_lon, max_lon

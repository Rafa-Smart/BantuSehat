"""Batas input radar: jumlah kata obat dan panjang pencarian geocode dibatasi.

Mencegah permintaan yang memperbesar beban ke layanan pihak ketiga (geocode, tautan obat).
"""

import unittest

from pydantic import ValidationError

from app.presentation.api.v1.schemas.radar_schemas import RadarNearbyRequest


class RadarInputLimitsTests(unittest.TestCase):
    def test_kata_obat_maksimal_dua_puluh(self):
        RadarNearbyRequest(latitude=-6.2, longitude=106.8, medicine_keywords=["parasetamol"] * 20)
        with self.assertRaises(ValidationError):
            RadarNearbyRequest(latitude=-6.2, longitude=106.8, medicine_keywords=["parasetamol"] * 21)

    def test_pencarian_geocode_dibatasi_seratus_dua_puluh_karakter(self):
        from app.main import app

        schema = app.openapi()
        params = schema["paths"]["/api/v1/radar/geocode"]["get"]["parameters"]
        q = next(p for p in params if p["name"] == "q")
        self.assertEqual(q["schema"]["maxLength"], 120)
        self.assertEqual(q["schema"]["minLength"], 2)


if __name__ == "__main__":
    unittest.main()

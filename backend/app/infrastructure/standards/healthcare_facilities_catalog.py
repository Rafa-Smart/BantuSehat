"""
Katalog legacy untuk referensi migrasi saja.
Seluruh identitas, alamat, koordinat, telepon, status IGD, dan jam buka belum memiliki
provenance per fasilitas; jangan tampilkan atau impor sebagai data terverifikasi.
"""

from typing import List, Dict, Any

FACILITIES_MASTER_DATA: List[Dict[str, Any]] = [
    # --- RUMAH SAKIT UMUM & IGD 24 JAM / RUJUKAN KANKER ---
    {
        "name": "RSUP Dr. Cipto Mangunkusumo (RSCM)",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-1500115",
        "address": "Jl. Diponegoro No. 71, Kenari, Senen, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1973,
        "longitude": 106.8488,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RS Kanker Dharmais (Pusat Kanker Nasional)",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-5681570",
        "address": "Jl. Letjen S. Parman Kav. 84-86, Slipi, Palmerah, Jakarta Barat",
        "city": "Jakarta Barat",
        "latitude": -6.1887,
        "longitude": 106.7972,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUD Tarakan Jakarta (IGD 24 Jam)",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-3503003",
        "address": "Jl. Kyai Caringin No. 7, Cideng, Gambir, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1706,
        "longitude": 106.8093,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUP Dr. Hasan Sadikin (RSHS Bandung)",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "022-2034953",
        "address": "Jl. Pasteur No. 38, Pasteur, Sukajadi, Kota Bandung",
        "city": "Bandung",
        "latitude": -6.8974,
        "longitude": 107.5979,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUD Dr. Soetomo Surabaya (IGD 24 Jam)",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "031-5501078",
        "address": "Jl. Mayjen Prof. Dr. Moestopo No. 6-8, Gubeng, Surabaya",
        "city": "Surabaya",
        "latitude": -7.2687,
        "longitude": 112.7588,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUP Dr. Sardjito Yogyakarta",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "0274-631190",
        "address": "Jl. Kesehatan No. 1, Sekip, Sleman, DI Yogyakarta",
        "city": "Yogyakarta",
        "latitude": -7.7686,
        "longitude": 110.3736,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUP Dr. Kariadi Semarang",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "024-8413476",
        "address": "Jl. Dr. Sutomo No. 16, Randusari, Semarang Selatan",
        "city": "Semarang",
        "latitude": -6.9942,
        "longitude": 110.4079,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUP H. Adam Malik Medan",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "061-8360143",
        "address": "Jl. Bunga Lau No. 17, Kemenangan Tani, Medan Tuntungan",
        "city": "Medan",
        "latitude": 3.5186,
        "longitude": 98.6083,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUP Dr. Wahidin Sudirohusodo Makassar",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "0411-584675",
        "address": "Jl. Perintis Kemerdekaan KM. 11, Tamalanrea, Kota Makassar",
        "city": "Makassar",
        "latitude": -5.1326,
        "longitude": 119.4939,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "RSUP Prof. Dr. I.G.N.G. Ngoerah (Sanglah Bali)",
        "type": "hospital",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "0361-227911",
        "address": "Jl. Diponegoro, Dauh Puri Klod, Denpasar Barat",
        "city": "Denpasar",
        "latitude": -8.6756,
        "longitude": 115.2127,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },

    # --- PUSKESMAS KECAMATAN / KLINIK TINGKAT 1 BPJS ---
    {
        "name": "Puskesmas Kecamatan Menteng",
        "type": "puskesmas",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-3143521",
        "address": "Jl. Pegangsaan Barat No. 27, Menteng, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1934,
        "longitude": 106.8378,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Puskesmas Kecamatan Gambir",
        "type": "puskesmas",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-3843511",
        "address": "Jl. Petojo Viil No. 1, Cideng, Gambir, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1685,
        "longitude": 106.8152,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Puskesmas Kecamatan Kebayoran Baru",
        "type": "puskesmas",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-7243912",
        "address": "Jl. Kyai Maja No. 3, Gunung, Kebayoran Baru, Jakarta Selatan",
        "city": "Jakarta Selatan",
        "latitude": -6.2415,
        "longitude": 106.7978,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Puskesmas Sukajadi Kota Bandung",
        "type": "puskesmas",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "022-2031145",
        "address": "Jl. Sukagalih No. 24, Sukajadi, Kota Bandung",
        "city": "Bandung",
        "latitude": -6.8833,
        "longitude": 107.5901,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Puskesmas Gubeng Kota Surabaya",
        "type": "puskesmas",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "031-5032541",
        "address": "Jl. Mojo III No. 1, Mojo, Gubeng, Kota Surabaya",
        "city": "Surabaya",
        "latitude": -7.2721,
        "longitude": 112.7562,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },

    # --- APOTEK RESMI TERDAFTAR BPOM & JARINGAN RESMI ---
    {
        "name": "Apotek Kimia Farma Salemba (24 Jam)",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-3909772",
        "address": "Jl. Salemba Raya No. 20, Kenari, Senen, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1945,
        "longitude": 106.8512,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek K-24 Matraman (24 Jam)",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-85908612",
        "address": "Jl. Matraman Raya No. 112, Kebon Manggis, Jakarta Timur",
        "city": "Jakarta Timur",
        "latitude": -6.2052,
        "longitude": 106.8576,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek K-24 Cikini Raya (24 Jam)",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-31902424",
        "address": "Jl. Cikini Raya No. 45, Menteng, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1912,
        "longitude": 106.8398,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek Century Grand Indonesia",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-23580556",
        "address": "Grand Indonesia East Mall LG Fl, Jl. M.H. Thamrin No. 1, Jakarta Pusat",
        "city": "Jakarta Pusat",
        "latitude": -6.1942,
        "longitude": 106.8219,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek Guardian Senayan City",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "021-72781200",
        "address": "Senayan City LG-05, Jl. Asia Afrika Lot 19, Gelora, Tanah Abang",
        "city": "Jakarta Pusat",
        "latitude": -6.2274,
        "longitude": 106.7979,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek Kimia Farma Diponegoro Bandung (24 Jam)",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "022-7201889",
        "address": "Jl. Diponegoro No. 26, Citarum, Bandung Wetan, Kota Bandung",
        "city": "Bandung",
        "latitude": -6.9023,
        "longitude": 107.6189,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek K-24 Dharmawangsa Surabaya (24 Jam)",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "031-5042424",
        "address": "Jl. Dharmawangsa No. 34, Kertajaya, Gubeng, Surabaya",
        "city": "Surabaya",
        "latitude": -7.2754,
        "longitude": 112.7571,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    },
    {
        "name": "Apotek Kimia Farma Sudirman Yogyakarta (24 Jam)",
        "type": "pharmacy",
        "is_24_hours": None,
        "has_emergency_room": None,
        "phone_number": "0274-562145",
        "address": "Jl. Jend. Sudirman No. 58, Kotabaru, Gondokusuman, Yogyakarta",
        "city": "Yogyakarta",
        "latitude": -7.7828,
        "longitude": 110.3705,
        "verified_bpom": False,
        "source": "legacy_unverified_seed"
    }
]

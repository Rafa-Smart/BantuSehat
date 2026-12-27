from abc import ABC, abstractmethod
from typing import Optional, Dict, Any, List
from app.domain.entities.soap_record import SoapMedicalRecord

class BaseSoapRepository(ABC):
    """
    Abstraksi pengumpulan data multimodal pasien lintas tabel
    (profiles, consultations, lab_records, skin_records, wound_records)
    dan persistensi lembar SOAP RME.
    """

    @abstractmethod
    async def get_patient_profile(self, user_id: str) -> Dict[str, Any]:
        """Ambil data profil dasar pasien (nama, tanggal lahir, jenis kelamin, alergi, komorbid)."""
        pass

    @abstractmethod
    async def get_consultation_data(
        self, user_id: str, consultation_id: str
    ) -> Optional[Dict[str, Any]]:
        """Ambil keluhan utama, riwayat chat, dan urgensi triase dari sesi konsultasi tertentu."""
        pass

    @abstractmethod
    async def get_patient_lab_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Ambil riwayat hasil tes darah LOINC pasien."""
        pass

    @abstractmethod
    async def get_patient_skin_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Ambil riwayat pemeriksaan lesi kulit DermaScan pasien."""
        pass

    @abstractmethod
    async def get_patient_wound_records(
        self, user_id: str, consultation_id: Optional[str] = None,
        record_ids: Optional[List[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Ambil riwayat pemeriksaan luka WoundScan pasien."""
        pass

    async def get_latest_screening_record(self, user_id: str) -> Optional[Dict[str, Any]]:
        """Ambil hasil skrining terbaru milik pasien bila tersedia."""
        return None

    async def get_patient_measurements(
        self, user_id: str, limit: int = 20
    ) -> List[Dict[str, Any]]:
        """Ambil riwayat pengukuran alat (PPG, penglihatan, tremor, astigmatisma) pasien."""
        return []

    async def get_patient_reminders(
        self, user_id: str, limit: int = 10
    ) -> List[Dict[str, Any]]:
        """Ambil pengingat obat/perawatan luka aktif milik pasien."""
        return []

    async def get_consultation_full_data(
        self, user_id: str, consultation_id: str
    ) -> Optional[Dict[str, Any]]:
        """Ambil sesi konsultasi lengkap dengan percakapan pasien dan AI."""
        return await self.get_consultation_data(user_id, consultation_id)

    async def get_screening_record_by_id(
        self, user_id: str, record_id: str
    ) -> Optional[Dict[str, Any]]:
        """Ambil hasil skrining klinis berdasarkan ID spesifik milik pasien."""
        return None

    async def get_measurements_by_ids(
        self, user_id: str, record_ids: List[str]
    ) -> List[Dict[str, Any]]:
        """Ambil riwayat pengukuran deteksi dini berdasarkan daftar ID spesifik milik pasien."""
        return []

    @abstractmethod
    async def save_soap_record(self, record: SoapMedicalRecord) -> str:
        """Simpan dokumen SOAP yang telah diverifikasi ke basis data."""
        pass

    async def update_soap_record(self, record: SoapMedicalRecord) -> str:
        """Perbarui dokumen SOAP yang sudah ada (append entri terenkripsi & hash baru)."""
        raise NotImplementedError

    async def get_soap_record(self, record_id: str) -> Optional[SoapMedicalRecord]:
        """Ambil dokumen SOAP untuk proses render/export."""
        return None

    async def delete_soap_record(self, record_id: str, user_id: str) -> bool:
        """Hapus permanen satu dokumen SOAP milik pasien; True bila ada yang terhapus."""
        raise NotImplementedError

    async def list_soap_records(self, user_id: str, limit: int = 50) -> List[SoapMedicalRecord]:
        """Ambil dokumen SOAP tersimpan milik pasien, terbaru lebih dahulu."""
        raise NotImplementedError

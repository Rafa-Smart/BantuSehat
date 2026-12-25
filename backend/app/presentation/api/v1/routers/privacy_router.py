from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field, StrictBool

from app.presentation.rate_limiting import patient_rate_limit
from app.application.use_cases.get_patient_consent import GetPatientConsentUseCase
from app.application.use_cases.record_patient_consent import (
    RecordPatientConsentUseCase,
)
from app.application.use_cases.withdraw_patient_consent import WithdrawPatientConsentUseCase
from app.core.errors import ThirdPartyServiceError
from app.domain.entities.patient_consent import PATIENT_PRIVACY_NOTICE_VERSION
from app.presentation.dependencies import (
    get_patient_consent_use_case,
    get_record_patient_consent_use_case,
    get_withdraw_patient_consent_use_case,
)
from app.presentation.patient_security import get_current_user_id


router = APIRouter(prefix="/privacy", tags=["Patient Privacy"])


class PrivacyNoticeSection(BaseModel):
    heading: str
    body: str


class PrivacyNotice(BaseModel):
    version: str
    title: str
    sections: list[PrivacyNoticeSection]


class PatientConsentStatus(BaseModel):
    accepted: bool
    notice_version: str
    accepted_at: str | None
    notice: PrivacyNotice


class RecordPatientConsentRequest(BaseModel):
    notice_version: str = Field(min_length=1, max_length=64)
    privacy_notice_accepted: StrictBool
    health_data_processing_accepted: StrictBool
    ai_processing_acknowledged: StrictBool


ACTIVE_NOTICE = PrivacyNotice(
    version=PATIENT_PRIVACY_NOTICE_VERSION,
    title="Pemberitahuan privasi dan data kesehatan",
    sections=[
        PrivacyNoticeSection(
            heading="Data yang diproses",
            body=(
                "Fitur klinis memproses teks keluhan, jawaban wawancara, dokumen hasil "
                "laboratorium, foto kulit atau luka, serta kata kunci pencarian obat yang "
                "Anda kirim. Kueri obat diproses backend dan Supabase untuk mencari katalog; "
                "penghitung batas pemakaian dikaitkan ke akun. Hasil klinis terkait akun "
                "agar dapat ditampilkan kembali sebagai riwayat dan ringkasan SOAP."
            ),
        ),
        PrivacyNoticeSection(
            heading="Penyimpanan dan penghapusan",
            body=(
                "Data akun disimpan pada layanan Supabase dan foto medis di bucket privat. "
                "Anda dapat meminta penghapusan akun dari aplikasi; penghapusan data aktif "
                "dan foto dilakukan sebelum akun Auth dihapus. Masa simpan backup mengikuti "
                "konfigurasi layanan infrastruktur dan perlu ditetapkan oleh pengelola. Jika "
                "persetujuan ditarik, fitur klinis dikunci; data yang sudah tersimpan tetap "
                "ada sampai akun dihapus."
            ),
        ),
        PrivacyNoticeSection(
            heading="Pemrosesan oleh penyedia AI",
            body=(
                "Permintaan chatbot dan analisis yang menggunakan AI dapat mengirim teks "
                "atau gambar yang Anda berikan ke Google Gemini untuk diproses. Jangan "
                "mengirim data orang lain atau informasi yang tidak diperlukan."
            ),
        ),
        PrivacyNoticeSection(
            heading="Pencarian fasilitas dan lokasi",
            body=(
                "Jika Anda memakai Radar, koordinat GPS atau alamat pencarian dikirim "
                "ke backend dan layanan peta/geocoding untuk mencari fasilitas. Lokasi "
                "tidak disimpan sebagai rekam medis oleh aplikasi; penyedia jaringan "
                "dapat memproses metadata koneksi sesuai kebijakan mereka."
            ),
        ),
        PrivacyNoticeSection(
            heading="Batasan kesehatan",
            body=(
                "BantuSehat memberikan informasi dan skrining awal, bukan diagnosis atau "
                "pengganti tenaga kesehatan. Jika kondisi darurat atau memburuk, segera "
                "hubungi layanan darurat atau fasilitas kesehatan."
            ),
        ),
    ],
)


def _status(consent) -> PatientConsentStatus:
    return PatientConsentStatus(
        accepted=consent is not None,
        notice_version=PATIENT_PRIVACY_NOTICE_VERSION,
        accepted_at=consent.accepted_at if consent else None,
        notice=ACTIVE_NOTICE,
    )


@router.get("/consent", response_model=PatientConsentStatus)
async def get_consent_status(
    user_id: str = Depends(get_current_user_id),
    use_case: GetPatientConsentUseCase = Depends(get_patient_consent_use_case),
):
    try:
        return _status(await use_case.execute(user_id))
    except ThirdPartyServiceError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Status persetujuan belum dapat diperiksa. Coba lagi nanti.",
        ) from None
    except ValueError as exc:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, str(exc)) from None


@router.post(
    "/consent",
    response_model=PatientConsentStatus,
    dependencies=[Depends(patient_rate_limit("consent_write", per_minute=10, per_hour=30))],
)
async def record_consent(
    payload: RecordPatientConsentRequest,
    user_id: str = Depends(get_current_user_id),
    use_case: RecordPatientConsentUseCase = Depends(get_record_patient_consent_use_case),
):
    try:
        consent = await use_case.execute(
            user_id=user_id,
            notice_version=payload.notice_version,
            privacy_notice_accepted=payload.privacy_notice_accepted,
            health_data_processing_accepted=payload.health_data_processing_accepted,
            ai_processing_acknowledged=payload.ai_processing_acknowledged,
        )
        return _status(consent)
    except ThirdPartyServiceError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Persetujuan belum dapat disimpan. Fitur kesehatan belum dibuka.",
        ) from None
    except ValueError as exc:
        code = status.HTTP_409_CONFLICT if "diperbarui" in str(exc) else status.HTTP_422_UNPROCESSABLE_CONTENT
        raise HTTPException(code, str(exc)) from None


@router.post(
    "/consent/withdraw",
    status_code=status.HTTP_204_NO_CONTENT,
    dependencies=[Depends(patient_rate_limit("consent_write", per_minute=10, per_hour=30))],
)
async def withdraw_consent(
    user_id: str = Depends(get_current_user_id),
    use_case: WithdrawPatientConsentUseCase = Depends(get_withdraw_patient_consent_use_case),
):
    try:
        await use_case.execute(user_id)
        return None
    except ThirdPartyServiceError:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "Penarikan persetujuan belum tersimpan. Coba lagi sebelum keluar.",
        ) from None
    except ValueError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from None

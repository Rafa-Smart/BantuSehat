import type { PatientConsent, PrivacyNoticeSection } from '@/domain/entities/patient-consent';
import type { IPatientConsentRepository } from '@/domain/repositories/patient-consent-repository';
import { CSRF_HEADER } from '@/core/security/csrf';

export const FALLBACK_PATIENT_CONSENT: PatientConsent = {
  accepted: false,
  noticeVersion: '2026-11-11-v2',
  acceptedAt: null,
  noticeTitle: 'Pemberitahuan privasi dan data kesehatan',
  noticeSections: [
    {
      heading: 'Data yang diproses',
      body: 'Fitur klinis memproses teks keluhan, jawaban wawancara, dokumen hasil laboratorium, foto kulit atau luka, serta kata kunci pencarian obat yang Anda kirim. Kueri obat diproses backend dan Supabase untuk mencari katalog; penghitung batas pemakaian dikaitkan ke akun. Hasil klinis terkait akun agar dapat ditampilkan kembali sebagai riwayat dan ringkasan SOAP.',
    },
    {
      heading: 'Penyimpanan dan penghapusan',
      body: 'Data akun disimpan pada layanan Supabase dan foto medis di bucket privat. Anda dapat meminta penghapusan akun dari aplikasi; penghapusan data aktif dan foto dilakukan sebelum akun Auth dihapus. Masa simpan backup mengikuti konfigurasi layanan infrastruktur dan perlu ditetapkan oleh pengelola. Jika persetujuan ditarik, fitur klinis dikunci; data yang sudah tersimpan tetap ada sampai akun dihapus.',
    },
    {
      heading: 'Pemrosesan oleh penyedia AI',
      body: 'Permintaan chatbot dan analisis yang menggunakan AI dapat mengirim teks atau gambar yang Anda berikan ke Google Gemini untuk diproses. Jangan mengirim data orang lain atau informasi yang tidak diperlukan.',
    },
    {
      heading: 'Pencarian fasilitas dan lokasi',
      body: 'Jika Anda memakai Radar, koordinat GPS atau alamat pencarian dikirim ke backend dan layanan peta/geocoding untuk mencari fasilitas. Lokasi tidak disimpan sebagai rekam medis oleh aplikasi; penyedia jaringan dapat memproses metadata koneksi sesuai kebijakan mereka.',
    },
    {
      heading: 'Batasan kesehatan',
      body: 'BantuSehat memberikan informasi dan skrining awal, bukan diagnosis atau pengganti tenaga kesehatan. Jika kondisi darurat atau memburuk, segera hubungi layanan darurat atau fasilitas kesehatan.',
    },
  ],
};

export type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export class PatientConsentRepositoryImpl implements IPatientConsentRepository {
  private readonly fetcher: Fetcher;

  constructor(fetcher?: Fetcher) {
    this.fetcher = fetcher ?? ((input, init) => fetch(input, init));
  }

  async getStatus(): Promise<PatientConsent> {
    try {
      const response = await this.fetcher('/api/healty/privacy/consent', {
        headers: { accept: 'application/json' },
      });
      if (!response.ok) return FALLBACK_PATIENT_CONSENT;
      const data = await response.json();
      return this.parseConsent(data);
    } catch {
      return FALLBACK_PATIENT_CONSENT;
    }
  }

  async accept(noticeVersion: string): Promise<PatientConsent> {
    const payload = {
      notice_version: noticeVersion,
      privacy_notice_accepted: true,
      health_data_processing_accepted: true,
      ai_processing_acknowledged: true,
    };

    const response = await this.fetcher('/api/healty/privacy/consent', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as Record<string, unknown>;
      const message =
        (typeof errData?.detail === 'string' && errData.detail) ||
        (typeof errData?.message === 'string' && errData.message) ||
        (response.status === 401
          ? 'Sesi pasien tidak aktif atau telah berakhir. Silakan masuk kembali.'
          : response.status === 403
            ? 'Permintaan ditolak oleh sistem keamanan (CSRF). Silakan muat ulang halaman.'
            : 'Persetujuan privasi belum berhasil disimpan.');
      const error = new Error(message);
      (error as unknown as { status: number }).status = response.status;
      throw error;
    }

    const data = await response.json();
    return this.parseConsent(data);
  }

  async withdraw(): Promise<void> {
    await this.fetcher('/api/healty/privacy/consent/withdraw', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({}),
    });
  }

  private parseConsent(data: unknown): PatientConsent {
    if (!data || typeof data !== 'object') return FALLBACK_PATIENT_CONSENT;
    const obj = data as Record<string, unknown>;

    const accepted = Boolean(obj.accepted);
    const noticeVersion = typeof obj.notice_version === 'string' ? obj.notice_version : FALLBACK_PATIENT_CONSENT.noticeVersion;
    const acceptedAt = typeof obj.accepted_at === 'string' ? obj.accepted_at : null;

    let noticeTitle = FALLBACK_PATIENT_CONSENT.noticeTitle;
    let noticeSections: PrivacyNoticeSection[] = FALLBACK_PATIENT_CONSENT.noticeSections;

    if (obj.notice && typeof obj.notice === 'object') {
      const noticeObj = obj.notice as Record<string, unknown>;
      if (typeof noticeObj.title === 'string') {
        noticeTitle = noticeObj.title;
      }
      if (Array.isArray(noticeObj.sections)) {
        noticeSections = noticeObj.sections
          .filter((s) => s && typeof s === 'object' && typeof s.heading === 'string' && typeof s.body === 'string')
          .map((s) => ({ heading: String(s.heading), body: String(s.body) }));
      }
    }

    return {
      accepted,
      noticeVersion,
      acceptedAt,
      noticeTitle,
      noticeSections,
    };
  }
}

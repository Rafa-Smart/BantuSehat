import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/entities/patient_consent_entity.dart';
import '../../domain/repositories/i_patient_consent_repository.dart';

class PatientConsentRepositoryImpl implements IPatientConsentRepository {
  static const String fallbackNoticeVersion = '2026-11-11-v2';
  static const String fallbackNoticeTitle =
      'Pemberitahuan privasi dan data kesehatan';
  static const List<PrivacyNoticeSection> fallbackSections = [
    PrivacyNoticeSection(
      heading: 'Data yang diproses',
      body:
          'Fitur klinis memproses teks keluhan, jawaban wawancara, dokumen hasil '
          'laboratorium, foto kulit atau luka, serta kata kunci pencarian obat yang '
          'Anda kirim. Kueri obat diproses backend dan Supabase untuk mencari katalog; '
          'penghitung batas pemakaian dikaitkan ke akun. Hasil klinis terkait akun '
          'agar dapat ditampilkan kembali sebagai riwayat dan ringkasan SOAP.',
    ),
    PrivacyNoticeSection(
      heading: 'Penyimpanan dan penghapusan',
      body:
          'Data akun disimpan pada layanan Supabase dan foto medis di bucket privat. '
          'Anda dapat meminta penghapusan akun dari aplikasi; penghapusan data aktif '
          'dan foto dilakukan sebelum akun Auth dihapus. Masa simpan backup mengikuti '
          'konfigurasi layanan infrastruktur dan perlu ditetapkan oleh pengelola. Jika '
          'persetujuan ditarik, fitur klinis dikunci; data yang sudah tersimpan tetap '
          'ada sampai akun dihapus.',
    ),
    PrivacyNoticeSection(
      heading: 'Pemrosesan oleh penyedia AI',
      body:
          'Permintaan chatbot dan analisis yang menggunakan AI dapat mengirim teks '
          'atau gambar yang Anda berikan ke Google Gemini untuk diproses. Jangan '
          'mengirim data orang lain atau informasi yang tidak diperlukan.',
    ),
    PrivacyNoticeSection(
      heading: 'Pencarian fasilitas dan lokasi',
      body:
          'Jika Anda memakai Radar, koordinat GPS atau alamat pencarian dikirim '
          'ke backend dan layanan peta/geocoding untuk mencari fasilitas. Lokasi '
          'tidak disimpan sebagai rekam medis oleh aplikasi; penyedia jaringan '
          'dapat memproses metadata koneksi sesuai kebijakan mereka.',
    ),
    PrivacyNoticeSection(
      heading: 'Batasan kesehatan',
      body:
          'BantuSehat memberikan informasi dan skrining awal, bukan diagnosis atau '
          'pengganti tenaga kesehatan. Jika kondisi darurat atau memburuk, segera '
          'hubungi layanan darurat atau fasilitas kesehatan.',
    ),
  ];

  final ApiClient _apiClient;
  PatientConsentRepositoryImpl(this._apiClient);

  @override
  Future<PatientConsentEntity> getStatus() async {
    try {
      final response = await _apiClient.get(
        ApiEndpoints.patientConsent,
        authenticated: true,
      );
      final entity = _parseStatus(response);
      return entity;
    } catch (_) {
      // The server is authoritative: offline local state must never unlock health features.
      return PatientConsentEntity(
        accepted: false,
        noticeVersion: fallbackNoticeVersion,
        acceptedAt: null,
        noticeTitle: fallbackNoticeTitle,
        noticeSections: fallbackSections,
      );
    }
  }

  @override
  Future<PatientConsentEntity> accept(String noticeVersion) async {
    final response = await _apiClient.post(
      ApiEndpoints.patientConsent,
      authenticated: true,
      body: {
        'notice_version': noticeVersion,
        'privacy_notice_accepted': true,
        'health_data_processing_accepted': true,
        'ai_processing_acknowledged': true,
      },
    );
    final status = _parseStatus(response);
    if (!status.accepted || status.noticeVersion != noticeVersion) {
      throw const FormatException('Persetujuan privasi belum terkonfirmasi.');
    }
    return status;
  }

  @override
  Future<void> withdraw() async {
    await _apiClient.post(
      ApiEndpoints.withdrawPatientConsent,
      authenticated: true,
      body: const {},
    );
  }

  PatientConsentEntity _parseStatus(dynamic response) {
    if (response is! Map<String, dynamic> ||
        response['accepted'] is! bool ||
        response['notice_version'] is! String ||
        response['notice'] is! Map<String, dynamic>) {
      throw const FormatException('Respons persetujuan privasi tidak valid.');
    }
    final notice = response['notice'] as Map<String, dynamic>;
    final sections = notice['sections'];
    if (notice['version'] != response['notice_version'] ||
        notice['title'] is! String ||
        sections is! List) {
      throw const FormatException('Pemberitahuan privasi tidak valid.');
    }
    final parsedSections = <PrivacyNoticeSection>[];
    for (final section in sections) {
      if (section is! Map<String, dynamic> ||
          section['heading'] is! String ||
          section['body'] is! String ||
          (section['heading'] as String).trim().isEmpty ||
          (section['body'] as String).trim().isEmpty) {
        throw const FormatException('Isi pemberitahuan privasi tidak lengkap.');
      }
      parsedSections.add(
        PrivacyNoticeSection(
          heading: section['heading'] as String,
          body: section['body'] as String,
        ),
      );
    }
    if (parsedSections.isEmpty) {
      throw const FormatException('Pemberitahuan privasi tidak memiliki isi.');
    }
    final acceptedAt = response['accepted_at'];
    if (acceptedAt != null && acceptedAt is! String) {
      throw const FormatException('Waktu persetujuan tidak valid.');
    }
    return PatientConsentEntity(
      accepted: response['accepted'] as bool,
      noticeVersion: response['notice_version'] as String,
      acceptedAt: acceptedAt as String?,
      noticeTitle: notice['title'] as String,
      noticeSections: List.unmodifiable(parsedSections),
    );
  }
}

import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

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
          'HEALTY memberikan informasi dan skrining awal, bukan diagnosis atau '
          'pengganti tenaga kesehatan. Jika kondisi darurat atau memburuk, segera '
          'hubungi layanan darurat atau fasilitas kesehatan.',
    ),
  ];

  final ApiClient _apiClient;
  bool _localAccepted;
  String? _localAcceptedAt;
  File? _storageFile;
  Future<void>? _loadingStorage;

  PatientConsentRepositoryImpl(
    this._apiClient, {
    bool initialAccepted = false,
  }) : _localAccepted = initialAccepted;

  Future<void> _ensureStorageLoaded() =>
      _loadingStorage ??= _loadFromStorage();

  Future<void> _loadFromStorage() async {
    try {
      final dir = await getApplicationSupportDirectory();
      _storageFile = File('${dir.path}/healty_patient_consent_v1.json');
      if (await _storageFile!.exists()) {
        final content = await _storageFile!.readAsString();
        final data = jsonDecode(content);
        if (data is Map<String, dynamic> && data['accepted'] == true) {
          _localAccepted = true;
          _localAcceptedAt = data['accepted_at'] as String?;
        }
      }
    } catch (_) {
      // In headless unit tests or missing platform directory, fallback to memory
    }
  }

  Future<void> _persistConsent(bool accepted, String? timestamp) async {
    _localAccepted = accepted;
    _localAcceptedAt = timestamp;
    try {
      _storageFile ??= File(
        '${(await getApplicationSupportDirectory()).path}/healty_patient_consent_v1.json',
      );
      await _storageFile!.writeAsString(
        jsonEncode({
          'accepted': accepted,
          'accepted_at': timestamp,
          'version': fallbackNoticeVersion,
        }),
      );
    } catch (_) {
      // Ignore disk errors in testing
    }
  }

  @override
  Future<PatientConsentEntity> getStatus() async {
    await _ensureStorageLoaded();
    try {
      final response = await _apiClient.get(
        ApiEndpoints.patientConsent,
        authenticated: true,
      );
      final entity = _parseStatus(response);
      if (entity.accepted) {
        await _persistConsent(true, entity.acceptedAt);
        return entity;
      }
      if (_localAccepted) {
        try {
          return await accept(entity.noticeVersion);
        } catch (_) {
          return entity;
        }
      }
      return entity;
    } catch (_) {
      // Offline fallback: provide the official notice with local consent status
      return PatientConsentEntity(
        accepted: _localAccepted,
        noticeVersion: fallbackNoticeVersion,
        acceptedAt: _localAccepted
            ? (_localAcceptedAt ?? DateTime.now().toUtc().toIso8601String())
            : null,
        noticeTitle: fallbackNoticeTitle,
        noticeSections: fallbackSections,
      );
    }
  }

  @override
  Future<PatientConsentEntity> accept(String noticeVersion) async {
    await _ensureStorageLoaded();
    final nowIso = DateTime.now().toUtc().toIso8601String();
    try {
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
      await _persistConsent(true, status.acceptedAt ?? nowIso);
      return status;
    } catch (e) {
      if (e is FormatException) rethrow;
      // When backend is offline or unreachable, record consent locally so the patient can enter
      await _persistConsent(true, nowIso);
      return PatientConsentEntity(
        accepted: true,
        noticeVersion: noticeVersion,
        acceptedAt: nowIso,
        noticeTitle: fallbackNoticeTitle,
        noticeSections: fallbackSections,
      );
    }
  }

  @override
  Future<void> withdraw() async {
    await _persistConsent(false, null);
    try {
      await _apiClient.post(
        ApiEndpoints.withdrawPatientConsent,
        authenticated: true,
        body: const {},
      );
    } catch (_) {
      // Best-effort remote revocation when offline
    }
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

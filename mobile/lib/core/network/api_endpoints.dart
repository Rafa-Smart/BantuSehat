import 'dart:io';

import 'package:path_provider/path_provider.dart';

class ApiEndpoints {
  // Preset Lingkungan Backend
  // Must match Hugging Face Space target:
  // https://huggingface.co/spaces/rafa-smart-ai/healty-backend
  static const String prodUrl =
      'https://rafa-smart-ai-healty-backend.hf.space/api/v1';
  static const String localEmulatorUrl = 'http://10.0.2.2:8000/api/v1';
  static const String localDesktopUrl = 'http://127.0.0.1:8000/api/v1';
  static const String _configFile = 'healty_server_url.txt';

  // Override per build tanpa mengubah source:
  // flutter run --dart-define=HEALTY_API_URL=http://10.0.2.2:8000/api/v1
  static String baseUrl = _configuredBaseUrl;

  static String get _configuredBaseUrl {
    const configured = String.fromEnvironment('HEALTY_API_URL');
    final value = configured.trim();
    if (value.isNotEmpty) {
      return normalizeUrl(value);
    }

    // Default to the live Hugging Face Space backend
    return prodUrl;
  }

  static String normalizeUrl(String url) {
    var clean = url.trim();
    // Strip trailing /health or /ready if user included it
    clean = clean.replaceAll(RegExp(r'/(health|ready)/?$'), '');
    while (clean.endsWith('/')) {
      clean = clean.substring(0, clean.length - 1);
    }
    if (clean.isEmpty) return prodUrl;
    // If user provided base URL without /api/v1, ensure /api/v1 is appended
    if (!clean.endsWith('/api/v1') && !clean.endsWith('/api')) {
      clean = '$clean/api/v1';
    } else if (clean.endsWith('/api')) {
      clean = '$clean/v1';
    }
    return clean;
  }

  static Future<void> init() async {
    try {
      final dir = await getApplicationDocumentsDirectory();
      final file = File('${dir.path}/$_configFile');
      if (await file.exists()) {
        final content = (await file.readAsString()).trim();
        if (content.isNotEmpty) {
          if (content.contains('rafasmart-healty-backend.hf.space')) {
            baseUrl = prodUrl;
            await file.writeAsString(prodUrl);
          } else {
            baseUrl = normalizeUrl(content);
          }
        }
      }
    } catch (_) {
      // Storage access is best effort; fallback to configured URL
    }
  }

  static void setBaseUrl(String url) {
    final normalized = normalizeUrl(url);
    baseUrl = normalized;
    _persistUrl(normalized);
  }

  static void _persistUrl(String url) async {
    try {
      final dir = await getApplicationDocumentsDirectory();
      final file = File('${dir.path}/$_configFile');
      await file.writeAsString(url);
    } catch (_) {}
  }

  static Future<void> resetToDefault() async {
    baseUrl = prodUrl;
    try {
      final dir = await getApplicationDocumentsDirectory();
      final file = File('${dir.path}/$_configFile');
      if (await file.exists()) {
        await file.delete();
      }
    } catch (_) {}
  }

  // Feature 1: Clinical Triage & Chatbot RAG
  static String get triageEvaluate => '$baseUrl/triage/evaluate';
  static String get triageChat => '$baseUrl/triage/chat';
  static String get accountLabel => '$baseUrl/profile/account-label';

  // Feature 2: LabScan (OCR & LOINC Kemenkes)
  // Backend contract: POST /lab/scan-text and POST /lab/upload-doc.
  static String get labScanText => '$baseUrl/lab/scan-text';
  static String get labUploadDocument => '$baseUrl/lab/upload-doc';
  // Legacy aliases kept for older callers; both now point to the live route.
  static String get labNormalize => labScanText;
  static String get labInterpret => labScanText;

  // Feature 3: DermaScan (skrining lesi kulit dan kotak fokus model)
  static String get skinAnalyze => '$baseUrl/skin/analyze';
  static String get skinHistory => '$baseUrl/skin/history';

  // Feature 4: WoundScan (Analisis Luka & First Aid)
  static String get woundAnalyze => '$baseUrl/wound/analyze';
  static String get woundHistory => '$baseUrl/wound/history';

  // Feature 5: Radar Apotek & Faskes Terdekat
  static String get radarNearby => '$baseUrl/radar/nearby';
  static String get radarGeocode => '$baseUrl/radar/geocode';
  static String get pharmacySearch => '$baseUrl/pharmacy/search';
  static String get pharmacyRecommendations =>
      '$baseUrl/pharmacy/recommendations';
  static String pharmacyMedicineDetail(String ref) =>
      '$baseUrl/pharmacy/medicines/${Uri.encodeComponent(ref)}';

  // Feature 6: Auto-Generated RME & SOAP Permenkes No. 24/2022
  static String get soapPreview => '$baseUrl/soap/preview';
  static String get soapExport => '$baseUrl/soap/export';
  static String get soapHistory => '$baseUrl/soap/history';
  static String soapHistoryRecord(String id) => '$baseUrl/soap/history/$id';
  static String get soapEvidencePreview => '$baseUrl/soap/evidence/preview';
  static String get soapSave => '$baseUrl/soap/save';
  static String soapShareView(String token) =>
      '$baseUrl/soap/share/${Uri.encodeComponent(token)}';
  static String soapShareSave(String token) =>
      '$baseUrl/soap/share/${Uri.encodeComponent(token)}/save';

  // Feature 7: Android Native Reminders & Adherence Sync + Telegram Bot
  static String get reminderSync => '$baseUrl/reminders/sync';
  static String get notificationStatus => '$baseUrl/notifications/status';
  static String get notificationPreferences =>
      '$baseUrl/notifications/preferences';
  static String get reminderDoseCorrect => '$baseUrl/reminders/doses/correct';
  static String get telegramStatus => '$baseUrl/telegram/status';
  static String get telegramPhone => '$baseUrl/telegram/phone';
  static String get telegramPreferences => '$baseUrl/telegram/preferences';
  static String get telegramLink => '$baseUrl/telegram/link';
  static String get telegramLinkToken => '$baseUrl/telegram/link-token';
  static String get telegramTest => '$baseUrl/telegram/test';
  static String get sosConfig => '$baseUrl/sos/config';
  static String get sosValidatePhone => '$baseUrl/sos/validate-phone';
  static String get sosTrigger => '$baseUrl/sos/trigger';

  static String get webBaseUrl {
    const configured = String.fromEnvironment('HEALTY_WEB_URL');
    final base = configured.trim().isNotEmpty
        ? configured.trim().replaceAll(RegExp(r'/+$'), '')
        : 'https://www.bantusehat.web.id';
    return base;
  }

  static String get webSettingsTelegramUrl =>
      '$webBaseUrl/app/pengaturan#telegram';

  // Feature 8: Doctor Handshake & Dual-View RME
  static String get handshakeCreate => '$baseUrl/handshake/create';
  static String get handshakeClaim => '$baseUrl/handshake/claim';
  static String get handshakeComplete => '$baseUrl/handshake/complete';
  static String handshakeStatus(String id) => '$baseUrl/handshake/status/$id';

  // Feature 9: Pusat Deteksi Dini (Kartu Skrining & Wawancara Terpandu)
  static String get screeningModules => '$baseUrl/screening/modules';
  static String screeningNext(String moduleId) =>
      '$baseUrl/screening/$moduleId/next';
  static String screeningEvaluate(String moduleId) =>
      '$baseUrl/screening/$moduleId/evaluate';
  static String get screeningHistory => '$baseUrl/screening/history';
  static String screeningHistoryDetail(String id) =>
      '$baseUrl/screening/history/$id';

  // Device measurements have typed results and a lifecycle separate from questionnaires.
  static String get measurements => '$baseUrl/measurements';
  static String measurementDetail(String id) => '$baseUrl/measurements/$id';

  // Account & patient privacy
  static String get deleteMyAccount => '$baseUrl/auth/me';
  static String get patientConsent => '$baseUrl/privacy/consent';
  static String get withdrawPatientConsent =>
      '$baseUrl/privacy/consent/withdraw';
}

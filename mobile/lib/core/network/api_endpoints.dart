import 'dart:io';

class ApiEndpoints {
  // Preset Lingkungan Backend
  // Must match deploy/huggingface/push_to_hf.sh's default Space target:
  // https://huggingface.co/spaces/rafasmart/healty-backend
  static const String prodUrl =
      'https://rafasmart-healty-backend.hf.space/api/v1';
  static const String localEmulatorUrl = 'http://10.0.2.2:8000/api/v1';
  static const String localDesktopUrl = 'http://127.0.0.1:8000/api/v1';

  // Override per build tanpa mengubah source:
  // flutter run --dart-define=HEALTY_API_URL=http://10.0.2.2:8000/api/v1
  static String baseUrl = _configuredBaseUrl;

  static String get _configuredBaseUrl {
    const configured = String.fromEnvironment('HEALTY_API_URL');
    final value = configured.trim();
    if (value.isNotEmpty) {
      return value.endsWith('/') ? value.substring(0, value.length - 1) : value;
    }

    // Debug builds should talk to the backend started by the developer.
    // Release builds use the deployed Space URL unless overridden above.
    if (!const bool.fromEnvironment('dart.vm.product')) {
      return Platform.isAndroid ? localEmulatorUrl : localDesktopUrl;
    }
    return prodUrl;
  }

  static void setBaseUrl(String url) {
    baseUrl = url;
  }

  // Feature 1: Clinical Triage & Chatbot RAG
  static String get triageEvaluate => '$baseUrl/triage/evaluate';
  static String get triageChat => '$baseUrl/triage/chat';

  // Feature 2: LabScan (OCR & LOINC Kemenkes)
  // Backend contract: POST /lab/scan-text and POST /lab/upload-doc.
  static String get labScanText => '$baseUrl/lab/scan-text';
  static String get labUploadDocument => '$baseUrl/lab/upload-doc';
  // Legacy aliases kept for older callers; both now point to the live route.
  static String get labNormalize => labScanText;
  static String get labInterpret => labScanText;

  // Feature 3: DermaScan (skrining lesi kulit dan kotak fokus model)
  static String get skinAnalyze => '$baseUrl/skin/analyze';

  // Feature 4: WoundScan (Analisis Luka & First Aid)
  static String get woundAnalyze => '$baseUrl/wound/analyze';

  // Feature 5: Radar Apotek & Faskes Terdekat
  static String get radarNearby => '$baseUrl/radar/nearby';
  static String get radarGeocode => '$baseUrl/radar/geocode';
  static String get pharmacySearch => '$baseUrl/pharmacy/search';

  // Feature 6: Auto-Generated RME & SOAP Permenkes No. 24/2022
  static String get soapPreview => '$baseUrl/soap/preview';
  static String get soapExport => '$baseUrl/soap/export';

  // Feature 7: Android Native Reminders & Adherence Sync
  static String get reminderSync => '$baseUrl/reminders/sync';

  // Account & patient privacy
  static String get deleteMyAccount => '$baseUrl/auth/me';
  static String get patientConsent => '$baseUrl/privacy/consent';
  static String get withdrawPatientConsent =>
      '$baseUrl/privacy/consent/withdraw';
}

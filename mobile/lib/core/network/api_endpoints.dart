class ApiEndpoints {
  // Default URL untuk Android Emulator (10.0.2.2 mengarah ke host machine localhost)
  // Atau gunakan http://127.0.0.1:8000/api/v1 bila dijalankan di Linux desktop / web
  static String baseUrl = 'http://10.0.2.2:8000/api/v1';

  // Feature 1: Clinical Triage & Chatbot RAG
  static String get triageEvaluate => '$baseUrl/triage/evaluate';
  static String get triageChat => '$baseUrl/triage/chat';

  // Feature 2: LabScan (OCR & LOINC Kemenkes)
  static String get labNormalize => '$baseUrl/lab/normalize';
  static String get labInterpret => '$baseUrl/lab/interpret';

  // Feature 3: DermaScan (Skrining Kanker Kulit & Grad-CAM)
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
}

/// Body permintaan SOS setara `triggerSosAlert` web (`web/src/data/sos/sos-client.ts`).
/// Kunci yang tidak ada nilainya tidak dikirim, sama seperti JSON.stringify di web.
Map<String, dynamic> buildSosTriggerBody({
  required String triggerSource,
  String? customMessage,
  double? latitude,
  double? longitude,
  double? accuracyMeters,
}) {
  final hasLocation = latitude != null && longitude != null;
  return {
    'trigger_source': triggerSource,
    'custom_message': ?customMessage,
    if (hasLocation) 'latitude': latitude,
    if (hasLocation) 'longitude': longitude,
    'accuracy_meters': ?accuracyMeters,
  };
}

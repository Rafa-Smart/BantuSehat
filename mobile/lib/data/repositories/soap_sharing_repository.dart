import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';
import '../../domain/repositories/i_soap_bundle_sharing.dart';

class SoapSharingRepository implements ISoapBundleSharing {
  final ApiClient _client;
  SoapSharingRepository(this._client);

  String get _base => '${ApiEndpoints.baseUrl}/soap';

  Future<bool> isActive(String recordId) async {
    final response = await _client.get(
      '$_base/history/$recordId/share',
      authenticated: true,
    );
    return response['active'] == true;
  }

  /// Satu tautan untuk beberapa catatan yang dipilih pasien.
  @override
  Future<({String bundleId, String url})> shareBundle(
    List<String> recordIds, {
    Map<String, Object>? shareOptions,
  }) async {
    final response = await _client.post(
      '$_base/share-bundles',
      authenticated: true,
      body: {
        'record_ids': recordIds,
        'share_options':
            shareOptions ??
            const {
              'include_address': false,
              'include_phone': false,
              'include_emergency_contact': false,
              'include_nik': false,
            },
      },
    );
    final url = response['url'];
    final bundleId = response['bundle_id'];
    if (url is! String || url.isEmpty || bundleId is! String) {
      throw const FormatException('Tautan SOAP tidak valid.');
    }
    return (bundleId: bundleId, url: url);
  }

  @override
  Future<void> revokeBundle(String bundleId) async {
    await _client.delete('$_base/share-bundles/$bundleId', authenticated: true);
  }

  Future<void> revoke(String recordId) async {
    await _client.delete('$_base/history/$recordId/share', authenticated: true);
  }

  Future<Map<String, dynamic>> read(String token) async {
    final response = await _client.get('$_base/share/$token');
    if (response is! Map<String, dynamic>) {
      throw const FormatException('SOAP tidak valid.');
    }
    return response;
  }

  Future<void> save(String token) async {
    await _client.post('$_base/share/$token/save', authenticated: true);
  }

  Future<List<Map<String, dynamic>>> doctorHistory() async {
    final response = await _client.get(
      '$_base/doctor/history',
      authenticated: true,
    );
    final rows = response['records'];
    if (rows is! List) throw const FormatException('Riwayat SOAP tidak valid.');
    return rows.cast<Map<String, dynamic>>();
  }

  Future<void> sendToSession(String appointmentId, String recordId) async {
    await _client.post(
      '$_base/session/$appointmentId',
      authenticated: true,
      body: {'record_id': recordId},
    );
  }

  Future<List<Map<String, dynamic>>> sessionRecords(
    String appointmentId,
  ) async {
    final response = await _client.get(
      '$_base/session/$appointmentId',
      authenticated: true,
    );
    final rows = response['records'];
    if (rows is! List) throw const FormatException('SOAP sesi tidak valid.');
    return rows.cast<Map<String, dynamic>>();
  }

  /// SOAP yang dikirim pasien ke satu konsultasi; tetap terbaca dokter dan pasien setelah sesi selesai.
  Future<List<Map<String, dynamic>>> consultationHistory(
    String appointmentId,
  ) async {
    final response = await _client.get(
      '$_base/session/$appointmentId/history',
      authenticated: true,
    );
    final rows = response['records'];
    if (rows is! List) {
      throw const FormatException('Riwayat SOAP konsultasi tidak valid.');
    }
    return rows.cast<Map<String, dynamic>>();
  }

  /// Dokter: semua SOAP yang pasien konsultasi ini pernah kirim ke dokter tersebut, di konsultasi mana pun.
  Future<List<Map<String, dynamic>>> patientHistory(
    String appointmentId,
  ) async {
    final response = await _client.get(
      '$_base/session/$appointmentId/patient-history',
      authenticated: true,
    );
    final rows = response['records'];
    if (rows is! List) {
      throw const FormatException('Riwayat SOAP pasien tidak valid.');
    }
    return rows.cast<Map<String, dynamic>>();
  }

  /// Pasien menarik SOAP yang pernah dikirim ke konsultasi ini.
  Future<void> removeFromSession(String appointmentId, String recordId) async {
    await _client.delete(
      '$_base/session/$appointmentId/$recordId',
      authenticated: true,
    );
  }

  Future<void> saveSession(String appointmentId, String recordId) async {
    await _client.post(
      '$_base/session/$appointmentId/$recordId/save',
      authenticated: true,
    );
  }
}

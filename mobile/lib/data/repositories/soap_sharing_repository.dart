import '../../core/network/api_client.dart';
import '../../core/network/api_endpoints.dart';

class SoapSharingRepository {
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

  Future<String> share(
    String recordId, {
    Map<String, bool>? shareOptions,
  }) async {
    final response = await _client.post(
      '$_base/history/$recordId/share',
      authenticated: true,
      body:
          shareOptions ??
          const {
            'include_address': false,
            'include_phone': false,
            'include_emergency_contact': false,
            'include_nik': false,
          },
    );
    final url = response['url'];
    if (url is! String || url.isEmpty) {
      throw const FormatException('Tautan SOAP tidak valid.');
    }
    return url;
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

  Future<void> saveSession(String appointmentId, String recordId) async {
    await _client.post(
      '$_base/session/$appointmentId/$recordId/save',
      authenticated: true,
    );
  }
}

import 'package:flutter/services.dart';

class AndroidEmergencyService {
  static const MethodChannel _channel = MethodChannel(
    'id.healty.mobile/emergency',
  );

  final MethodChannel channel;

  const AndroidEmergencyService({MethodChannel? customChannel})
    : channel = customChannel ?? _channel;

  Future<bool> checkEmergencyAction() async {
    try {
      final result = await channel.invokeMethod<bool>('checkEmergencyAction');
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> dialEmergency119() async {
    try {
      final result = await channel.invokeMethod<bool>('dialEmergency119');
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  Future<String?> getSavedIceProfileJson(String? patientId) async {
    try {
      return await channel.invokeMethod<String?>('getIceProfile', {
        'patientId': patientId,
      });
    } on MissingPluginException {
      return null;
    }
  }

  Future<bool> saveIceProfileJson(String profileJson, String? patientId) async {
    try {
      final result = await channel.invokeMethod<bool>('saveIceProfile', {
        'profileJson': profileJson,
        'patientId': patientId,
      });
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }
}

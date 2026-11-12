import 'package:flutter/services.dart';

class AndroidAlarmService {
  static const MethodChannel _channel = MethodChannel('id.healty.mobile/reminders');

  final MethodChannel channel;

  const AndroidAlarmService({MethodChannel? customChannel})
      : channel = customChannel ?? _channel;

  Future<bool> scheduleExactAlarm({
    required String reminderId,
    required String title,
    required String time, // format "HH:mm"
    required String message,
  }) async {
    try {
      final result = await channel.invokeMethod<bool>('scheduleExactAlarm', {
        'reminderId': reminderId,
        'title': title,
        'time': time,
        'message': message,
      });
      return result ?? true;
    } on MissingPluginException {
      // Graceful fallback saat testing atau platform channel belum ter-wire
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> cancelAlarm(String reminderId) async {
    try {
      final result = await channel.invokeMethod<bool>('cancelAlarm', {
        'reminderId': reminderId,
      });
      return result ?? true;
    } on MissingPluginException {
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> showNotificationWithActions({
    required String reminderId,
    required String title,
    required String message,
  }) async {
    try {
      final result = await channel.invokeMethod<bool>('showNotification', {
        'reminderId': reminderId,
        'title': title,
        'message': message,
        'actions': ['taken', 'snooze'],
      });
      return result ?? true;
    } on MissingPluginException {
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> updateWidget({
    required String title,
    required String time,
    String? dosage,
    String? type,
  }) async {
    try {
      final result = await channel.invokeMethod<bool>('updateWidget', {
        'title': title,
        'time': time,
        'dosage': dosage,
        'type': type,
      });
      return result ?? true;
    } on MissingPluginException {
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<bool> checkOpenRemindersAction() async {
    try {
      final result = await channel.invokeMethod<bool>('checkOpenRemindersAction');
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }
}

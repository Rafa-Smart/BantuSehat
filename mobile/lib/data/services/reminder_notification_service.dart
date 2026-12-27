import 'package:flutter/services.dart';

import '../../domain/repositories/i_reminder_notification_service.dart';

class ReminderNotificationService implements IReminderNotificationService {
  static const MethodChannel _channel = MethodChannel(
    'id.healty.mobile/reminders',
  );

  final MethodChannel channel;

  const ReminderNotificationService({MethodChannel? customChannel})
    : channel = customChannel ?? _channel;

  @override
  Future<bool> requestNotificationPermission() async {
    try {
      return await channel.invokeMethod<bool>(
            'requestNotificationPermission',
          ) ??
          false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<bool> scheduleExactAlarm({
    required String reminderId,
    required String title,
    required String time, // format "HH:mm"
    required String message,
    required DateTime startDate,
    DateTime? endDate,
  }) async {
    try {
      final result = await channel.invokeMethod<bool>('scheduleExactAlarm', {
        'reminderId': reminderId,
        'title': title,
        'time': time,
        'message': message,
        'startDate': startDate.toIso8601String().substring(0, 10),
        'endDate': endDate?.toIso8601String().substring(0, 10) ?? '',
      });
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<bool> cancelAlarm(String reminderId) async {
    try {
      final result = await channel.invokeMethod<bool>('cancelAlarm', {
        'reminderId': reminderId,
      });
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  @override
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
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  @override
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
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }

  @override
  Future<bool> requestPinWidget() async {
    try {
      return await channel.invokeMethod<bool>('requestPinWidget') ?? false;
    } catch (_) {
      return false;
    }
  }

  Future<bool> checkOpenRemindersAction() async {
    try {
      final result = await channel.invokeMethod<bool>(
        'checkOpenRemindersAction',
      );
      return result ?? false;
    } on MissingPluginException {
      return false;
    } catch (_) {
      return false;
    }
  }
}

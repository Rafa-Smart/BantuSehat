abstract interface class IReminderNotificationService {
  Future<bool> requestNotificationPermission();

  Future<bool> scheduleExactAlarm({
    required String reminderId,
    required String title,
    required String time,
    required String message,
    required DateTime startDate,
    DateTime? endDate,
  });

  Future<bool> cancelAlarm(String reminderId);

  Future<bool> showNotificationWithActions({
    required String reminderId,
    required String title,
    required String message,
  });

  Future<bool> updateWidget({
    required String title,
    required String time,
    String? dosage,
    String? type,
  });
}

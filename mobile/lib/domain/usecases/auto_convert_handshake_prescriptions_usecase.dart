import '../entities/doctor_handshake_entity.dart';
import '../entities/reminder_entity.dart';
import 'schedule_medication_reminder_usecase.dart';

class AutoConvertHandshakePrescriptionsUseCase {
  final ScheduleMedicationReminderUseCase _scheduleMedicationUseCase;

  const AutoConvertHandshakePrescriptionsUseCase(
    this._scheduleMedicationUseCase,
  );

  Future<List<ReminderEntity>> execute({
    required String patientId,
    required List<PrescribedMedicationEntity> prescriptions,
  }) async {
    final now = DateTime.now();
    final results = <ReminderEntity>[];

    for (var i = 0; i < prescriptions.length; i++) {
      final rx = prescriptions[i];
      final reminderId = 'rx_doctor_${now.millisecondsSinceEpoch}_$i';
      final startDate = now;
      final endDate = rx.durationDays > 0
          ? startDate.add(Duration(days: rx.durationDays))
          : null;

      final reminder = await _scheduleMedicationUseCase.execute(
        id: reminderId,
        patientId: patientId,
        medicineName: rx.medicineName,
        dosageInstructions: rx.dosage,
        scheduledTimes: rx.resolvedScheduledTimes,
        startDate: startDate,
        endDate: endDate,
        source: ReminderSource.manual,
      );
      results.add(reminder);
    }

    return results;
  }
}

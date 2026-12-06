import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/adherence_log_entity.dart';
import 'package:healty_mobile/domain/entities/doctor_handshake_entity.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/domain/repositories/i_doctor_handshake_repository.dart';
import 'package:healty_mobile/domain/repositories/i_reminder_repository.dart';
import 'package:healty_mobile/domain/usecases/auto_convert_handshake_prescriptions_usecase.dart';
import 'package:healty_mobile/domain/usecases/create_doctor_handshake_usecase.dart';
import 'package:healty_mobile/domain/usecases/get_doctor_handshake_status_usecase.dart';
import 'package:healty_mobile/domain/usecases/schedule_medication_reminder_usecase.dart';

class MockDoctorHandshakeRepository implements IDoctorHandshakeRepository {
  Map<String, dynamic>? lastCreatedSoapBundle;
  DoctorHandshakeSessionEntity? nextSession;
  DoctorHandshakeStatusEntity? nextStatus;

  @override
  Future<DoctorHandshakeSessionEntity> createSession({
    required Map<String, dynamic> soapBundle,
  }) async {
    lastCreatedSoapBundle = soapBundle;
    return nextSession ??
        DoctorHandshakeSessionEntity(
          handshakeId: 'mock-handshake-123',
          pin: '8251',
          qrPayload: 'healty-handshake:mock-handshake-123:8251',
          webReviewUrl:
              'https://healty.app/periksa?id=mock-handshake-123&pin=8251',
          expiresAt: DateTime.now().add(const Duration(minutes: 10)),
          status: 'pending',
        );
  }

  @override
  Future<DoctorHandshakeStatusEntity> getStatus({
    required String handshakeId,
  }) async {
    return nextStatus ??
        DoctorHandshakeStatusEntity(
          handshakeId: handshakeId,
          status: 'completed',
          isExpired: false,
          prescribedMedications: const [
            PrescribedMedicationEntity(
              medicineName: 'Amoxicillin 500mg',
              dosage: '500mg 3x1 sehari sesudah makan',
              frequency: '3x1',
              scheduledTimes: ['07:00', '13:00', '19:00'],
              durationDays: 5,
            ),
          ],
        );
  }

  @override
  Future<Map<String, dynamic>> claimSession({
    required String handshakeId,
    required String pin,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<Map<String, dynamic>> completeSession({
    required String handshakeId,
    required String sessionToken,
    required List<Map<String, dynamic>> prescribedMedications,
    String? doctorNotes,
  }) async {
    throw UnimplementedError();
  }
}

class MockReminderRepository implements IReminderRepository {
  final List<ReminderEntity> saved = [];

  @override
  Future<void> saveReminder(ReminderEntity reminder) async {
    saved.add(reminder);
  }

  @override
  Future<List<ReminderEntity>> getReminders() async => saved;

  @override
  Future<void> toggleReminderActive(String id, bool isActive) async {}

  @override
  Future<void> updateReminder(ReminderEntity reminder) async {}

  @override
  Future<void> deleteReminder(String id) async {}

  @override
  Future<void> recordAdherence(AdherenceLogEntity log) async {}

  @override
  Future<void> correctDose(String reminderId, String scheduledTime, DateTime scheduledDate) async {}

  @override
  Future<List<AdherenceLogEntity>> getAdherenceLogs({String? reminderId}) async =>
      [];

  @override
  Future<int> syncWithCloud() async => 0;
}

void main() {
  group('CreateDoctorHandshakeUseCase', () {
    test('calls repository and returns session entity', () async {
      final repo = MockDoctorHandshakeRepository();
      final useCase = CreateDoctorHandshakeUseCase(repo);

      final bundle = {
        'subjective': {'complaint': 'Nyeri dada'},
      };
      final result = await useCase.execute(soapBundle: bundle);

      expect(repo.lastCreatedSoapBundle, bundle);
      expect(result.pin, '8251');
      expect(result.handshakeId, 'mock-handshake-123');
    });
  });

  group('GetDoctorHandshakeStatusUseCase', () {
    test('polls handshake status from repository', () async {
      final repo = MockDoctorHandshakeRepository();
      final useCase = GetDoctorHandshakeStatusUseCase(repo);

      final result = await useCase.execute(handshakeId: 'test-session-1');
      expect(result.status, 'completed');
      expect(result.prescribedMedications.length, 1);
    });
  });

  group('AutoConvertHandshakePrescriptionsUseCase', () {
    test('converts doctor prescriptions into patient reminders with exact times',
        () async {
      final reminderRepo = MockReminderRepository();
      final scheduleMedUseCase = ScheduleMedicationReminderUseCase(reminderRepo);
      final autoConvertUseCase =
          AutoConvertHandshakePrescriptionsUseCase(scheduleMedUseCase);

      final prescriptions = [
        const PrescribedMedicationEntity(
          medicineName: 'Amoxicillin 500mg',
          dosage: '500mg',
          frequency: '3x1 sesudah makan',
          scheduledTimes: ['07:00', '13:00', '19:00'],
          durationDays: 5,
        ),
        const PrescribedMedicationEntity(
          medicineName: 'Paracetamol 500mg',
          dosage: '500mg',
          frequency: '2x1 bila demam',
          durationDays: 3,
        ),
      ];

      final created = await autoConvertUseCase.execute(
        patientId: 'patient-uuid-1',
        prescriptions: prescriptions,
      );

      expect(created.length, 2);
      expect(reminderRepo.saved.length, 2);

      final amox = reminderRepo.saved.first;
      expect(amox.title, 'Amoxicillin 500mg');
      expect(amox.scheduledTimes, ['07:00', '13:00', '19:00']);
      expect(amox.isActive, isTrue);
      expect(amox.endDate, isNotNull);

      final pct = reminderRepo.saved.last;
      expect(pct.title, 'Paracetamol 500mg');
      expect(pct.scheduledTimes, ['07:00', '19:00']);
    });
  });
}

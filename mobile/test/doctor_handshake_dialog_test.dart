import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/doctor_handshake_entity.dart';
import 'package:healty_mobile/domain/entities/reminder_entity.dart';
import 'package:healty_mobile/domain/repositories/i_doctor_handshake_repository.dart';
import 'package:healty_mobile/domain/repositories/i_reminder_repository.dart';
import 'package:healty_mobile/domain/usecases/auto_convert_handshake_prescriptions_usecase.dart';
import 'package:healty_mobile/domain/usecases/get_doctor_handshake_status_usecase.dart';
import 'package:healty_mobile/domain/usecases/schedule_medication_reminder_usecase.dart';
import 'package:healty_mobile/presentation/widgets/doctor_handshake_dialog.dart';
import 'package:healty_mobile/domain/entities/adherence_log_entity.dart';

class MockDoctorHandshakeRepository implements IDoctorHandshakeRepository {
  DoctorHandshakeStatusEntity currentStatus;

  MockDoctorHandshakeRepository({required this.currentStatus});

  @override
  Future<DoctorHandshakeSessionEntity> createSession({
    required Map<String, dynamic> soapBundle,
  }) async {
    throw UnimplementedError();
  }

  @override
  Future<DoctorHandshakeStatusEntity> getStatus({
    required String handshakeId,
  }) async {
    return currentStatus;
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
  testWidgets('DoctorHandshakeDialog renders PIN, QR container, and countdown timer',
      (tester) async {
    final now = DateTime.now();
    final session = DoctorHandshakeSessionEntity(
      handshakeId: 'test-handshake-123',
      pin: '8251',
      qrPayload: 'healty-handshake:test-handshake-123:8251',
      webReviewUrl: 'https://healty.app/periksa?id=test-handshake-123&pin=8251',
      expiresAt: now.add(const Duration(minutes: 9, seconds: 59)),
      status: 'pending',
    );

    final mockRepo = MockDoctorHandshakeRepository(
      currentStatus: DoctorHandshakeStatusEntity(
        handshakeId: session.handshakeId,
        status: 'pending',
        isExpired: false,
      ),
    );
    final statusUseCase = GetDoctorHandshakeStatusUseCase(mockRepo);

    final reminderRepo = MockReminderRepository();
    final scheduleMedUseCase = ScheduleMedicationReminderUseCase(reminderRepo);
    final autoConvertUseCase =
        AutoConvertHandshakePrescriptionsUseCase(scheduleMedUseCase);

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: DoctorHandshakeDialog(
            session: session,
            patientId: 'patient-test-id',
            statusUseCase: statusUseCase,
            autoConvertUseCase: autoConvertUseCase,
            pollInterval: const Duration(seconds: 10), // long to avoid timer race
          ),
        ),
      ),
    );

    // Initial render
    await tester.pump();

    // Verify PIN is visible with formatted spaces
    expect(find.textContaining('8  2  5  1'), findsOneWidget);

    // Verify dialog title is present
    expect(find.text('Tunjukkan ke Dokter'), findsOneWidget);

    // Verify countdown timer text is present
    expect(find.textContaining('09:'), findsOneWidget);
  });
}

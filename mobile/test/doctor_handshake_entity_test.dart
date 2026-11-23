import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/doctor_handshake_entity.dart';

void main() {
  group('DoctorHandshakeSessionEntity', () {
    test('creates entity correctly and verifies expiration', () {
      final now = DateTime.now();
      final session = DoctorHandshakeSessionEntity(
        handshakeId: 'test-session-uuid',
        pin: '7419',
        qrPayload: 'healty-handshake:test-session-uuid:7419',
        webReviewUrl: 'https://healty.app/periksa?id=test-session-uuid&pin=7419',
        expiresAt: now.add(const Duration(minutes: 10)),
        status: 'pending',
      );

      expect(session.handshakeId, 'test-session-uuid');
      expect(session.pin, '7419');
      expect(session.isExpired, isFalse);
      expect(session.remainingSeconds > 0, isTrue);
    });

    test('detects expired session when expiresAt is in the past', () {
      final session = DoctorHandshakeSessionEntity(
        handshakeId: 'expired-uuid',
        pin: '1234',
        qrPayload: 'healty-handshake:expired-uuid:1234',
        webReviewUrl: 'https://healty.app/periksa?id=expired-uuid&pin=1234',
        expiresAt: DateTime.now().subtract(const Duration(minutes: 1)),
        status: 'expired',
      );

      expect(session.isExpired, isTrue);
      expect(session.remainingSeconds, 0);
    });
  });

  group('PrescribedMedicationEntity', () {
    test('provides sensible default schedule times from frequency string', () {
      const rx1 = PrescribedMedicationEntity(
        medicineName: 'Amoxicillin 500mg',
        dosage: '500mg',
        frequency: '3x1 sehari sesudah makan',
        durationDays: 5,
      );
      expect(rx1.resolvedScheduledTimes, ['07:00', '13:00', '19:00']);

      const rx2 = PrescribedMedicationEntity(
        medicineName: 'Paracetamol 500mg',
        dosage: '500mg',
        frequency: '2x1 bila demam',
        durationDays: 3,
      );
      expect(rx2.resolvedScheduledTimes, ['07:00', '19:00']);

      const rx3 = PrescribedMedicationEntity(
        medicineName: 'Amlodipine 5mg',
        dosage: '5mg',
        frequency: '1x1 pagi',
        durationDays: 30,
      );
      expect(rx3.resolvedScheduledTimes, ['07:00']);
    });

    test('preserves explicit scheduled times when provided', () {
      const rx = PrescribedMedicationEntity(
        medicineName: 'Insulin Glargine',
        dosage: '10 IU',
        frequency: '1x malam',
        scheduledTimes: ['21:00'],
        durationDays: 30,
      );
      expect(rx.resolvedScheduledTimes, ['21:00']);
    });
  });

  group('DoctorHandshakeStatusEntity', () {
    test('parses completed status and prescribed medications', () {
      final status = DoctorHandshakeStatusEntity(
        handshakeId: 'test-uuid',
        status: 'completed',
        isExpired: false,
        doctorNotes: 'Pasien dianjurkan istirahat cukup dan minum banyak air.',
        prescribedMedications: const [
          PrescribedMedicationEntity(
            medicineName: 'Cetirizine 10mg',
            dosage: '10mg',
            frequency: '1x1 malam',
            scheduledTimes: ['20:00'],
            durationDays: 7,
          ),
        ],
      );

      expect(status.isCompleted, isTrue);
      expect(status.prescribedMedications.length, 1);
      expect(status.prescribedMedications.first.medicineName, 'Cetirizine 10mg');
      expect(status.doctorNotes, contains('istirahat'));
    });
  });
}

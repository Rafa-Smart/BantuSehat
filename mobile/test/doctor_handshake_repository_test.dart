import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/doctor_handshake_repository_impl.dart';
import 'package:healty_mobile/core/network/api_endpoints.dart';

void main() {
  group('DoctorHandshakeRepositoryImpl JSON Parsing', () {
    test('parses create handshake response accurately', () {
      final json = {
        'handshake_id': '550e8400-e29b-41d4-a716-446655440000',
        'pin': '7419',
        'qr_payload': 'https://www.bantusehat.web.id/periksa?id=550e8400-e29b-41d4-a716-446655440000&pin=7419',
        'web_review_url': 'https://www.bantusehat.web.id/periksa?id=550e8400-e29b-41d4-a716-446655440000&pin=7419',
        'expires_at': '2026-11-23T12:00:00Z',
      };

      final session = DoctorHandshakeRepositoryImpl.parseCreateResponse(json);

      expect(session.handshakeId, '550e8400-e29b-41d4-a716-446655440000');
      expect(session.pin, '7419');
      expect(session.qrPayload, startsWith('https://'));
      expect(session.webReviewUrl, contains('www.bantusehat.web.id/periksa'));
      expect(session.status, 'pending');
      expect(session.expiresAt.isUtc, isTrue);
    });

    test('resolves legacy relative review URLs to the configured public web origin', () {
      final session = DoctorHandshakeRepositoryImpl.parseCreateResponse({
        'handshake_id': 'session-relative',
        'pin': '1234',
        'qr_payload': '/periksa?id=session-relative&pin=1234',
        'web_review_url': '/periksa?id=session-relative&pin=1234',
        'expires_at': '2026-11-23T12:00:00Z',
      });

      expect(
        session.webReviewUrl,
        startsWith('${ApiEndpoints.webBaseUrl}/periksa?'),
      );
    });

    test('parses status response with empty prescribed medications', () {
      final json = {
        'handshake_id': 'session-pending-1',
        'status': 'pending',
        'is_expired': false,
        'prescribed_medications': null,
        'doctor_notes': null,
      };

      final status = DoctorHandshakeRepositoryImpl.parseStatusResponse(json);

      expect(status.handshakeId, 'session-pending-1');
      expect(status.status, 'pending');
      expect(status.isCompleted, isFalse);
      expect(status.isExpired, isFalse);
      expect(status.prescribedMedications, isEmpty);
      expect(status.doctorNotes, isNull);
    });

    test(
      'parses completed status response with doctor prescriptions and notes',
      () {
        final json = {
          'handshake_id': 'session-completed-2',
          'status': 'completed',
          'is_expired': false,
          'doctor_notes':
              'Selesai periksa. Kontrol ulang 3 hari bila belum membaik.',
          'prescribed_medications': [
            {
              'medicine_name': 'Amoxicillin 500mg',
              'dosage': '500mg',
              'frequency': '3x1 sehari sesudah makan',
              'scheduled_times': ['07:00', '13:00', '19:00'],
              'duration_days': 5,
              'notes': 'Habiskan antibiotik ini',
            },
            {
              'medicine_name': 'Paracetamol 500mg',
              'dosage': '500mg',
              'frequency': '3x1 bila demam',
              'scheduled_times': [],
              'duration_days': 3,
              'notes': 'Hentikan bila sudah tidak demam',
            },
          ],
        };

        final status = DoctorHandshakeRepositoryImpl.parseStatusResponse(json);

        expect(status.isCompleted, isTrue);
        expect(status.prescribedMedications.length, 2);

        final amox = status.prescribedMedications[0];
        expect(amox.medicineName, 'Amoxicillin 500mg');
        expect(amox.dosage, '500mg');
        expect(amox.durationDays, 5);
        expect(amox.resolvedScheduledTimes, ['07:00', '13:00', '19:00']);

        final pct = status.prescribedMedications[1];
        expect(pct.medicineName, 'Paracetamol 500mg');
        expect(pct.durationDays, 3);
        // Resolved from 3x1
        expect(pct.resolvedScheduledTimes, ['07:00', '13:00', '19:00']);
      },
    );
  });
}

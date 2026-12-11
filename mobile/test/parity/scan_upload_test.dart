import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/medical_upload_policy.dart';

import 'parity_fixtures.dart';

void main() {
  group('paritas validasi unggah scan', () {
    for (final c in loadParityCases('scan_upload')) {
      test('${c.file}: ${c.description}', () {
        final input = c.input as Map<String, dynamic>;
        final String? error = switch (input['kind']) {
          'lab' => MedicalUploadPolicy.validateLab(
            fileName: input['file_name'] as String,
            sizeBytes: input['size_bytes'] as int,
            gender: input['gender'] as String?,
            patientAgeYears: input['patient_age_years'] as num?,
          ),
          _ => MedicalUploadPolicy.validateImage(
            fileName: input['file_name'] as String,
            sizeBytes: input['size_bytes'] as int,
          ),
        };
        final notes = error == null && input['kind'] != 'lab'
            ? MedicalUploadPolicy.sanitizeNotes(input['notes'] as String?)
            : null;
        expect({'error': error, 'notes': notes}, c.expected);
      });
    }
  });

  group('parseAge meniru input umur web', () {
    test('kosong, pecahan, dan di luar rentang menjadi null', () {
      expect(MedicalUploadPolicy.parseAge(''), isNull);
      expect(MedicalUploadPolicy.parseAge('7.5'), isNull);
      expect(MedicalUploadPolicy.parseAge('121'), isNull);
      expect(MedicalUploadPolicy.parseAge('-1'), isNull);
      expect(MedicalUploadPolicy.parseAge('abc'), isNull);
    });
    test('bilangan bulat 0..120 diterima, termasuk 7.0', () {
      expect(MedicalUploadPolicy.parseAge('0'), 0);
      expect(MedicalUploadPolicy.parseAge(' 45 '), 45);
      expect(MedicalUploadPolicy.parseAge('7.0'), 7);
      expect(MedicalUploadPolicy.parseAge('120'), 120);
    });
  });
}

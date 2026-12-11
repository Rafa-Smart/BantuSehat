import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/medical_profile_onboarding.dart';

import 'parity_fixtures.dart';

MedicalProfileDraft _draft(Map<String, dynamic> d) => MedicalProfileDraft(
  fullName: d['fullName'] as String,
  birthDate: d['birthDate'] as String,
  gender: d['gender'] as String,
  phone: d['phone'] as String,
  emergencyContact: d['emergencyContact'] as String,
  address: d['address'] as String,
  allergies: List<String>.from(d['allergies'] as List),
  chronicConditions: List<String>.from(d['chronicConditions'] as List),
  regularMedications: List<String>.from(d['regularMedications'] as List),
);

void main() {
  group('paritas wizard profil medis', () {
    for (final c in loadParityCases('profile_onboarding')) {
      test('${c.file}: ${c.description}', () {
        final input = c.input as Map<String, dynamic>;
        final draft = _draft(input['draft'] as Map<String, dynamic>);
        final result = hasAnyMedicalProfileField(draft)
            ? {
                'action': 'update',
                'payload': buildMedicalProfileUpdatePayload(draft, nik: input['nik'] as String?),
              }
            : {'action': 'skip'};
        expect(result, c.expected);
      });
    }
  });
}

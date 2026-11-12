import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/soap_repository_impl.dart';

Map<String, dynamic> response() => {
  'record_id': 'record-1',
  'record_number': 'RM-20261110-ABC123',
  'patient_name': 'Belum tercatat',
  'patient_nik_masked': 'Belum tersedia',
  'created_at': '10 November 2026 12:00 WIB',
  'subjective': <String, dynamic>{},
  'objective': <String, dynamic>{},
  'assessment': <String, dynamic>{},
  'plan': <String, dynamic>{},
  'integrity_hash_sha256': List.filled(64, 'a').join(),
  'legal_disclaimer': 'Pratinjau otomatis; bukan rekam medis resmi.',
};

void main() {
  test('accepts complete SOAP preview contract with an integrity hash', () {
    expect(
      () => SoapRepositoryImpl.validatePreviewResponse(response()),
      returnsNormally,
    );
  });

  test('accepts only a real HTML export for the requested SOAP record', () {
    expect(
      () => SoapRepositoryImpl.validateExportResponse({
        'record_id': 'record-1',
        'content': '<!DOCTYPE html><html><body>SOAP</body></html>',
        'mime_type': 'text/html',
        'filename': 'Resume_Medis_RM-1.html',
      }, expectedRecordId: 'record-1'),
      returnsNormally,
    );
  });

  test('rejects empty, mismatched, or mislabeled SOAP exports', () {
    final valid = {
      'record_id': 'record-1',
      'content': '<!DOCTYPE html><html></html>',
      'mime_type': 'text/html',
      'filename': 'Resume_Medis_RM-1.html',
    };
    for (final invalid in [
      {...valid, 'record_id': 'record-2'},
      {...valid, 'content': '[object Object]'},
      {...valid, 'mime_type': 'application/pdf'},
      {...valid, 'filename': '../unsafe.html'},
    ]) {
      expect(
        () => SoapRepositoryImpl.validateExportResponse(
          invalid,
          expectedRecordId: 'record-1',
        ),
        throwsFormatException,
      );
    }
  });

  test(
    'rejects missing SOAP sections instead of displaying empty sections',
    () {
      final value = response()..remove('objective');
      expect(
        () => SoapRepositoryImpl.validatePreviewResponse(value),
        throwsFormatException,
      );
    },
  );

  test('rejects malformed integrity hash and missing legal disclaimer', () {
    final badHash = response()..['integrity_hash_sha256'] = 'not-a-hash';
    expect(
      () => SoapRepositoryImpl.validatePreviewResponse(badHash),
      throwsFormatException,
    );

    final noDisclaimer = response()..remove('legal_disclaimer');
    expect(
      () => SoapRepositoryImpl.validatePreviewResponse(noDisclaimer),
      throwsFormatException,
    );
  });

  test('maps SOAP DermaScan object fields into visible findings', () {
    final findings = SoapRepositoryImpl.summarizeSkinFindings({
      'predicted_class': 'Nevus',
      'risk_level': 'low',
      'confidence': 0.8123,
      'abcde_score': 'Belum tercatat',
    });

    expect(findings, contains('Perkiraan visual model: Nevus'));
    expect(findings, contains('Tingkat risiko skrining: low'));
    expect(findings, contains('Temuan ABCDE: Belum tercatat'));
    expect(findings.join(' '), isNot(contains('0.8123')));
  });

  test(
    'maps SOAP WoundScan infection and unknown tetanus status carefully',
    () {
      final findings = SoapRepositoryImpl.summarizeWoundFindings({
        'wound_type': 'Pola luka sayat',
        'healing_phase': 'Belum dapat dinilai dari satu foto',
        'estimated_days': 'Belum diketahui',
        'infection_signs': false,
        'tetanus_risk': null,
      });

      expect(findings, anyElement(contains('infeksi tidak dapat disingkirkan')));
      expect(findings, contains('Penilaian tetanus belum tercatat.'));
      expect(findings, anyElement(contains('Belum dapat dinilai dari satu foto')));
    },
  );

  test('rejects malformed SOAP scan findings rather than hiding them', () {
    expect(
      () => SoapRepositoryImpl.summarizeSkinFindings(['lesion']),
      throwsFormatException,
    );
    expect(
      () => SoapRepositoryImpl.summarizeWoundFindings({
        'wound_type': 'Luka',
        'healing_phase': 'unknown',
        'estimated_days': 'unknown',
        'infection_signs': 'false',
        'tetanus_risk': null,
      }),
      throwsFormatException,
    );
  });
}

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/mappers/soap_evidence_mapper.dart';
import 'package:healty_mobile/domain/entities/soap_save_entities.dart';

import 'parity_fixtures.dart';

Object? _capture(Object? Function() fn) {
  try {
    return fn();
  } on FormatException catch (e) {
    return {'error': e.message};
  }
}

SoapSources _sources(Map<String, dynamic> raw) => SoapSources(
  consultationId: raw['consultation_id'] as String?,
  screeningRecordId: raw['screening_record_id'] as String?,
  measurementRecordIds: List<String>.from(raw['measurement_record_ids'] ?? const []),
  labRecordIds: List<String>.from(raw['lab_record_ids'] ?? const []),
  skinRecordIds: List<String>.from(raw['skin_record_ids'] ?? const []),
  woundRecordIds: List<String>.from(raw['wound_record_ids'] ?? const []),
  manualNote: raw['manual_note'] as String?,
);

void main() {
  group('paritas pratinjau bukti SOAP', () {
    for (final c in loadParityCases('soap_evidence')) {
      test('${c.file}: ${c.description}', () {
        expect(_capture(() => parseSoapEvidencePreview(c.input).toParityJson()), c.expected);
      });
    }
  });

  group('paritas body simpan SOAP', () {
    for (final c in loadParityCases('soap_save_request')) {
      test('${c.file}: ${c.description}', () {
        final input = c.input as Map<String, dynamic>;
        expect(
          buildSoapSaveBody(
            mode: input['mode'] == 'append' ? SoapSaveMode.append : SoapSaveMode.newRecord,
            targetRecordId: input['target_record_id'] as String?,
            sources: _sources(input['sources'] as Map<String, dynamic>),
            manualNote: input['manual_note'] as String,
          ),
          c.expected,
        );
      });
    }
  });

  group('paritas hasil simpan SOAP', () {
    for (final c in loadParityCases('soap_save_result')) {
      test('${c.file}: ${c.description}', () {
        expect(_capture(() => parseSoapSaveResult(c.input).toParityJson()), c.expected);
      });
    }
  });
}

import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/datasources/medical_remote_datasource.dart';
import 'package:healty_mobile/data/repositories/wound_repository_impl.dart';

class _WoundResponseDataSource extends MedicalRemoteDataSource {
  _WoundResponseDataSource(this.response);

  final Map<String, dynamic> response;

  @override
  Future<Map<String, dynamic>> uploadWoundImage({
    required File file,
    String? notes,
    String? consultationId,
    bool includeProfile = false,
  }) async => response;
}

Map<String, dynamic> _response({String emergencyLevel = 'red'}) => {
  'record_id': 'wound-1',
  'wound_type': 'Ulkus kaki kronis',
  'healing_phase': null,
  'estimated_healing_min_days': null,
  'estimated_healing_max_days': null,
  'infection_signs': false,
  'tetanus_risk': false,
  'emergency_level': emergencyLevel,
  'clinical_summary': 'Perlu penilaian tenaga kesehatan segera.',
  'first_aid_steps': [
    {
      'step_number': 1,
      'title': 'Cari penilaian',
      'instruction': 'Segera minta penilaian tenaga kesehatan.',
      'is_do_not': false,
    },
  ],
  'anti_myth_warnings': <String>[],
};

void main() {
  test(
    'WoundScan adapter preserves red urgency even without secondary flags',
    () async {
      final repository = WoundRepositoryImpl(
        _WoundResponseDataSource(_response()),
      );
      final result = await repository.uploadAndAnalyzeWound(
        file: File('ignored'),
      );

      expect(result.emergencyLevel, 'red');
      expect(result.isSevere, isTrue);
    },
  );

  test('WoundScan adapter rejects an unknown urgency level', () async {
    final repository = WoundRepositoryImpl(
      _WoundResponseDataSource(_response(emergencyLevel: 'critical')),
    );

    expect(
      () => repository.uploadAndAnalyzeWound(file: File('ignored')),
      throwsFormatException,
    );
  });
}

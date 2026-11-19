import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/data/repositories/lab_repository_impl.dart';
import 'package:healty_mobile/domain/entities/lab_entity.dart';

Map<String, dynamic> labResponse({
  String status = 'high',
  bool isPanic = false,
  int abnormalCount = 1,
  int panicCount = 0,
  bool hasPanicAlert = false,
}) => {
  'items': [
    {
      'test_name': 'Hemoglobin',
      'loinc_code': '718-7',
      'extracted_value': status == 'panic' ? 5.0 : 10.0,
      'unit': 'g/dL',
      'ref_min': 12.0,
      'ref_max': 16.0,
      'status': status,
      'is_panic': isPanic,
    },
  ],
  'total_tests': 1,
  'abnormal_count': abnormalCount,
  'panic_count': panicCount,
  'has_panic_alert': hasPanicAlert,
  'clinical_summary': 'Tinjau hasil ini bersama tenaga kesehatan.',
  'record_ids': ['lab-record-1'],
  'citations': <dynamic>[],
};

void main() {
  test('preserves valid abnormal lab result without marking it panic', () {
    final result = LabRepositoryImpl.parseLabScanResponse(labResponse());

    expect(result.biomarkers.single.status, BiomarkerStatus.high);
    expect(result.hasPanicValues, isFalse);
    expect(result.panicAlerts, isEmpty);
  });

  test('preserves explicitly marked critical values and panic alert', () {
    final result = LabRepositoryImpl.parseLabScanResponse(
      labResponse(
        status: 'panic',
        isPanic: true,
        panicCount: 1,
        hasPanicAlert: true,
      ),
    );

    expect(result.biomarkers.single.status, BiomarkerStatus.panic);
    expect(result.hasPanicValues, isTrue);
    expect(result.panicAlerts, hasLength(1));
  });

  test('rejects item panic flags that disagree with the clinical status', () {
    expect(
      () => LabRepositoryImpl.parseLabScanResponse(
        labResponse(
          status: 'panic',
          isPanic: false,
          panicCount: 1,
          hasPanicAlert: true,
        ),
      ),
      throwsFormatException,
    );
  });

  test('rejects inconsistent panic and abnormal totals', () {
    expect(
      () =>
          LabRepositoryImpl.parseLabScanResponse(labResponse(abnormalCount: 0)),
      throwsFormatException,
    );
  });
}

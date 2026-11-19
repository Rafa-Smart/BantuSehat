import 'dart:io';

import 'package:healty_mobile/data/models/derma_model.dart';
import 'package:healty_mobile/data/models/facility_model.dart';
import 'package:healty_mobile/data/models/lab_report_model.dart';
import 'package:healty_mobile/data/models/wound_model.dart';

void requireFormatException(String label, void Function() action) {
  try {
    action();
  } on FormatException {
    return;
  }
  throw StateError('$label: FormatException tidak dilempar.');
}

void main() {
  requireFormatException(
    'Lab item kosong',
    () => LabTestItemModel.fromJson({'test_name': 'Hemoglobin'}),
  );
  requireFormatException(
    'Lab response kosong',
    () => LabScanResultModel.fromJson({'items': []}),
  );
  requireFormatException(
    'Derma response kosong',
    () => SkinScanResultModel.fromJson({}),
  );
  requireFormatException('ABCDE kosong', () => ABCDEModel.fromJson({}));
  requireFormatException(
    'Wound response kosong',
    () => WoundScanResultModel.fromJson({}),
  );
  requireFormatException(
    'First aid step kosong',
    () => FirstAidStepModel.fromJson({}),
  );
  requireFormatException(
    'Facility kosong',
    () => HealthcareFacilityModel.fromJson({}),
  );
  requireFormatException(
    'Radar response kosong',
    () => RadarNearbyResultModel.fromJson({}),
  );

  stdout.writeln('PASS: medical response parsers reject incomplete data.');
}

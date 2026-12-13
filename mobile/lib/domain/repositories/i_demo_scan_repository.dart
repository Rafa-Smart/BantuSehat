import 'dart:io';

import '../entities/demo_scan_sample_entity.dart';

abstract class IDemoScanRepository {
  Future<List<DemoScanSampleEntity>> catalog();
  Future<File> materialize(DemoScanSampleEntity sample);
}

import 'dart:convert';
import 'dart:io';

import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../../domain/entities/demo_scan_sample_entity.dart';
import '../../domain/repositories/i_demo_scan_repository.dart';

class DemoScanRepositoryImpl implements IDemoScanRepository {
  static const _root = 'assets/demo_scans';

  @override
  Future<List<DemoScanSampleEntity>> catalog() async {
    final raw = await rootBundle.loadString('$_root/manifest.json');
    final samples =
        (jsonDecode(raw) as Map<String, dynamic>)['samples'] as List;
    return samples
        .cast<Map<String, dynamic>>()
        .map(
          (item) => DemoScanSampleEntity(
            id: item['id'] as String,
            kind: switch (item['tab']) {
              'lab' => DemoScanKind.lab,
              'skin' => DemoScanKind.skin,
              _ => DemoScanKind.wound,
            },
            title: item['title'] as String,
            assetPath: '$_root/${item['file']}',
          ),
        )
        .toList(growable: false);
  }

  @override
  Future<File> materialize(DemoScanSampleEntity sample) async {
    final data = await rootBundle.load(sample.assetPath);
    final dir = await getTemporaryDirectory();
    final fileName = sample.assetPath.split('/').last;
    final file = File('${dir.path}/demo_$fileName');
    await file.writeAsBytes(
      data.buffer.asUint8List(data.offsetInBytes, data.lengthInBytes),
      flush: true,
    );
    return file;
  }
}

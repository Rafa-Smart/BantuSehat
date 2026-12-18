import 'dart:convert';
import 'dart:io';

import 'package:healty_mobile/domain/services/early_detection/screening_evidence.dart';

void main(List<String> args) {
  final path = Platform.script.resolve(
    '../../web/src/presentation/early-detection/early-evidence.json',
  );
  final file = File.fromUri(path);
  final data = const JsonEncoder.withIndent('  ').convert({
    for (final topic in EvidenceTopic.values) topic.name: _exportTopic(topic),
  });
  final content = '$data\n';

  if (args.contains('--check')) {
    if (!file.existsSync() || file.readAsStringSync() != content) {
      stderr.writeln(
        'Sinkronkan rujukan web dengan export_early_detection_evidence.dart.',
      );
      exitCode = 1;
    }
    return;
  }

  file.writeAsStringSync(content);
}

Map<String, Object> _exportTopic(EvidenceTopic topic) {
  final evidence = screeningEvidence(topic);
  return {
    'title': evidence.title,
    'rationale': evidence.rationale,
    'data': evidence.data,
    'limitations': evidence.limitations,
    'sources': [
      for (final source in evidence.sources)
        {'title': source.name, 'href': source.url, 'summary': source.finding},
    ],
  };
}

import 'dart:convert';
import 'dart:io';

class ParityCase {
  final String file;
  final String description;
  final dynamic input;
  final dynamic expected;

  const ParityCase(this.file, this.description, this.input, this.expected);
}

Directory _resolveParityRoot() {
  for (final path in const ['../contracts/parity', 'contracts/parity']) {
    final dir = Directory(path);
    if (dir.existsSync()) return dir;
  }
  throw StateError('contracts/parity tidak ditemukan dari ${Directory.current.path}');
}

List<ParityCase> loadParityCases(String feature) {
  final dir = Directory('${_resolveParityRoot().path}/$feature');
  final files = dir
      .listSync()
      .whereType<File>()
      .where((f) => f.path.endsWith('.json'))
      .toList()
    ..sort((a, b) => a.path.compareTo(b.path));
  return files.map((f) {
    final raw = jsonDecode(f.readAsStringSync()) as Map<String, dynamic>;
    return ParityCase(
      f.uri.pathSegments.last,
      raw['description'] as String,
      raw['input'],
      raw['expected'],
    );
  }).toList(growable: false);
}

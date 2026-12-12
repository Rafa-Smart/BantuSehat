import 'dart:io';

import 'package:path_provider/path_provider.dart';

import 'image_metadata_stripper.dart';

/// Mengembalikan salinan berkas tanpa metadata GPS/EXIF bila formatnya JPEG atau PNG.
/// Berkas lain dikembalikan apa adanya.
Future<File> sanitizeImageForUpload(File source) async {
  final bytes = await source.readAsBytes();
  final cleaned = stripImageMetadata(bytes);
  if (cleaned.length == bytes.length) {
    return source;
  }
  final dir = await getTemporaryDirectory();
  final name = source.uri.pathSegments.last;
  final target = File('${dir.path}/clean_$name');
  await target.writeAsBytes(cleaned, flush: true);
  return target;
}

import 'dart:convert';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/services/image_metadata_stripper.dart';

List<int> _segment(int marker, List<int> payload) {
  final length = payload.length + 2;
  return [0xFF, marker, length >> 8, length & 0xFF, ...payload];
}

Uint8List _jpegWithGps() {
  final gps = ascii.encode('Exif\u0000\u0000GPS -6.2088,106.8456');
  return Uint8List.fromList([
    0xFF, 0xD8,
    ..._segment(0xE0, ascii.encode('JFIF\u0000')),
    ..._segment(0xE1, gps),
    ..._segment(0xFE, ascii.encode('comment')),
    ..._segment(0xDB, [0x00, 0x01, 0x02]),
    0xFF, 0xDA, 0x00, 0x02, 0x11, 0x22,
    0xFF, 0xD9,
  ]);
}

Uint8List _chunk(String type, List<int> data) {
  final length = data.length;
  return Uint8List.fromList([
    (length >> 24) & 0xFF, (length >> 16) & 0xFF, (length >> 8) & 0xFF, length & 0xFF,
    ...ascii.encode(type),
    ...data,
    0, 0, 0, 0,
  ]);
}

Uint8List _pngWithGps() {
  return Uint8List.fromList([
    0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    ..._chunk('IHDR', List.filled(13, 0)),
    ..._chunk('eXIf', ascii.encode('GPS -6.2088,106.8456')),
    ..._chunk('IDAT', [1, 2, 3]),
    ..._chunk('IEND', const []),
  ]);
}

bool _contains(Uint8List haystack, String needle) =>
    ascii.decode(haystack, allowInvalid: true).contains(needle);

void main() {
  test('JPEG: removes EXIF/GPS and comments but keeps JFIF and image data', () {
    final input = _jpegWithGps();
    final output = stripImageMetadata(input);

    expect(_contains(output, 'GPS'), isFalse);
    expect(_contains(output, 'comment'), isFalse);
    expect(_contains(output, 'JFIF'), isTrue);
    expect(output.sublist(0, 2), [0xFF, 0xD8]);
    expect(output.sublist(output.length - 2), [0xFF, 0xD9]);
    expect(output.length, lessThan(input.length));
    expect(output.sublist(output.length - 6), input.sublist(input.length - 6));
  });

  test('PNG: removes eXIf metadata chunk and keeps image chunks', () {
    final input = _pngWithGps();
    final output = stripImageMetadata(input);

    expect(_contains(output, 'GPS'), isFalse);
    expect(_contains(output, 'eXIf'), isFalse);
    expect(_contains(output, 'IHDR'), isTrue);
    expect(_contains(output, 'IDAT'), isTrue);
    expect(_contains(output, 'IEND'), isTrue);
  });

  test('unknown formats pass through unchanged', () {
    final input = Uint8List.fromList(ascii.encode('%PDF-1.4 GPS'));
    expect(stripImageMetadata(input), input);
  });

  test('malformed JPEG is rejected instead of leaking metadata', () {
    final broken = Uint8List.fromList([0xFF, 0xD8, 0xFF, 0xE1, 0x7F, 0xFF]);
    expect(() => stripImageMetadata(broken), throwsFormatException);
  });
}

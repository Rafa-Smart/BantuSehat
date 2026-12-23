import 'dart:typed_data';

const _pngSignature = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A];
const _pngMetadataChunks = {'eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME'};

bool isJpeg(Uint8List bytes) =>
    bytes.length > 3 &&
    bytes[0] == 0xFF &&
    bytes[1] == 0xD8 &&
    bytes[2] == 0xFF;

bool isPng(Uint8List bytes) {
  if (bytes.length < _pngSignature.length) return false;
  for (var i = 0; i < _pngSignature.length; i++) {
    if (bytes[i] != _pngSignature[i]) return false;
  }
  return true;
}

/// Menghapus EXIF (termasuk GPS), XMP, komentar, dan metadata teks dari JPEG/PNG.
/// Piksel dan profil warna (ICC, JFIF) tetap utuh. Format lain dikembalikan apa adanya.
Uint8List stripImageMetadata(Uint8List bytes) {
  if (isJpeg(bytes)) return _stripJpeg(bytes);
  if (isPng(bytes)) return _stripPng(bytes);
  return bytes;
}

Uint8List _stripJpeg(Uint8List bytes) {
  final out = BytesBuilder(copy: false)..add(bytes.sublist(0, 2));
  var i = 2;
  while (i + 1 < bytes.length) {
    if (bytes[i] != 0xFF) {
      throw const FormatException('Struktur JPEG tidak valid.');
    }
    final marker = bytes[i + 1];
    if (marker == 0xD9) {
      out.add(bytes.sublist(i, i + 2));
      return out.takeBytes();
    }
    if (marker == 0xDA) {
      out.add(bytes.sublist(i));
      return out.takeBytes();
    }
    final standalone = marker == 0x01 || (marker >= 0xD0 && marker <= 0xD7);
    if (standalone) {
      out.add(bytes.sublist(i, i + 2));
      i += 2;
      continue;
    }
    if (i + 3 >= bytes.length) {
      throw const FormatException('Struktur JPEG tidak valid.');
    }
    final length = (bytes[i + 2] << 8) | bytes[i + 3];
    final end = i + 2 + length;
    if (end > bytes.length) {
      throw const FormatException('Struktur JPEG tidak valid.');
    }
    if (!_isPrivateJpegSegment(marker)) {
      out.add(bytes.sublist(i, end));
    }
    i = end;
  }
  throw const FormatException('Struktur JPEG tidak valid.');
}

bool _isPrivateJpegSegment(int marker) {
  if (marker == 0xFE) return true;
  final isAppSegment = marker >= 0xE0 && marker <= 0xEF;
  final keepsAppSegment = marker == 0xE0 || marker == 0xE2;
  return isAppSegment && !keepsAppSegment;
}

Uint8List _stripPng(Uint8List bytes) {
  final out = BytesBuilder(copy: false)
    ..add(bytes.sublist(0, _pngSignature.length));
  var i = _pngSignature.length;
  while (i + 8 <= bytes.length) {
    final length =
        (bytes[i] << 24) |
        (bytes[i + 1] << 16) |
        (bytes[i + 2] << 8) |
        bytes[i + 3];
    final type = String.fromCharCodes(bytes.sublist(i + 4, i + 8));
    final end = i + 12 + length;
    if (end > bytes.length) {
      throw const FormatException('Struktur PNG tidak valid.');
    }
    if (!_pngMetadataChunks.contains(type)) {
      out.add(bytes.sublist(i, end));
    }
    i = end;
    if (type == 'IEND') break;
  }
  return out.takeBytes();
}

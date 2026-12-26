import 'dart:convert';
import 'dart:math';
import 'dart:typed_data';

import 'package:crypto/crypto.dart';

/// Hash kata sandi aplikasi: PBKDF2-HMAC-SHA256 dengan garam acak per perangkat.
/// Kata sandi tidak pernah disimpan; hanya garam + hasil.
class PasscodeHasher {
  const PasscodeHasher({this.iterations = 60000});

  final int iterations;

  String newSalt([Random? random]) {
    final rng = random ?? Random.secure();
    return base64Url.encode(List<int>.generate(16, (_) => rng.nextInt(256)));
  }

  String hash(String passcode, String salt, {int? rounds}) {
    final count = rounds ?? iterations;
    final hmac = Hmac(sha256, utf8.encode(passcode));
    final saltBytes = base64Url.decode(salt);
    // Satu blok (32 byte) sudah cukup untuk verifikasi.
    var u = hmac.convert([...saltBytes, 0, 0, 0, 1]).bytes;
    final result = Uint8List.fromList(u);
    for (var i = 1; i < count; i++) {
      u = hmac.convert(u).bytes;
      for (var j = 0; j < result.length; j++) {
        result[j] ^= u[j];
      }
    }
    return base64Url.encode(result);
  }

  /// Perbandingan waktu-konstan agar durasi tidak membocorkan kecocokan sebagian.
  bool verify(
    String passcode, {
    required String salt,
    required String expected,
    int? rounds,
  }) {
    final actual = hash(passcode, salt, rounds: rounds);
    if (actual.length != expected.length) return false;
    var diff = 0;
    for (var i = 0; i < actual.length; i++) {
      diff |= actual.codeUnitAt(i) ^ expected.codeUnitAt(i);
    }
    return diff == 0;
  }
}

/// Aturan kata sandi aplikasi (disatukan agar layar dan tes memakai aturan yang sama).
const int kAppLockMinLength = 6;

String? validateAppPasscode(String value) {
  if (value.length < kAppLockMinLength) {
    return 'Kata sandi aplikasi minimal $kAppLockMinLength karakter.';
  }
  if (value.length > 64) return 'Kata sandi aplikasi maksimal 64 karakter.';
  if (RegExp(r'^(.)\1+$').hasMatch(value)) {
    return 'Hindari karakter yang sama berulang.';
  }
  return null;
}

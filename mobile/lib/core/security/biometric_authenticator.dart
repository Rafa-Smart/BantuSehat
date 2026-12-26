import 'package:flutter/services.dart';
import 'package:local_auth/local_auth.dart';

/// Pembungkus sidik jari/wajah agar mudah diganti tiruan saat tes.
abstract interface class BiometricAuthenticator {
  /// Perangkat punya sensor DAN setidaknya satu sidik jari/wajah terdaftar.
  Future<bool> isAvailable();

  /// true bila pengguna lolos. Tidak pernah melempar: galat dianggap gagal.
  Future<bool> authenticate(String reason);
}

class LocalAuthBiometric implements BiometricAuthenticator {
  LocalAuthBiometric([LocalAuthentication? auth])
    : _auth = auth ?? LocalAuthentication();

  final LocalAuthentication _auth;

  @override
  Future<bool> isAvailable() async {
    try {
      if (!await _auth.isDeviceSupported() || !await _auth.canCheckBiometrics) {
        return false;
      }
      return (await _auth.getAvailableBiometrics()).isNotEmpty;
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }

  @override
  Future<bool> authenticate(String reason) async {
    try {
      // Hanya biometrik: PIN layar perangkat bukan pengganti kata sandi aplikasi.
      return await _auth.authenticate(
        localizedReason: reason,
        biometricOnly: true,
        persistAcrossBackgrounding: true,
      );
    } on PlatformException {
      return false;
    } on MissingPluginException {
      return false;
    }
  }
}

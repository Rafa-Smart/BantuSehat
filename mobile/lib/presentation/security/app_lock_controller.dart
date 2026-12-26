import 'package:flutter/foundation.dart';

import '../../core/security/biometric_authenticator.dart';
import '../../core/security/cooldown_guard.dart';
import '../../core/security/passcode_hasher.dart';
import '../../domain/repositories/i_app_lock_store.dart';

enum UnlockOutcome { success, wrongPasscode, coolingDown, notConfigured }

class UnlockResult {
  const UnlockResult(this.outcome, [this.wait = Duration.zero]);

  final UnlockOutcome outcome;
  final Duration wait;
}

/// Kunci aplikasi: kata sandi aplikasi + sidik jari opsional. Logika murni (tanpa widget)
/// sehingga bisa diuji; `locked` berubah → gerbang UI menampilkan layar kunci.
class AppLockController extends ChangeNotifier {
  AppLockController({
    required this.store,
    required this.biometric,
    this.hasher = const PasscodeHasher(),
    CooldownGuard? cooldown,
    this.graceAfterBackground = const Duration(seconds: 30),
    DateTime Function()? clock,
  }) : cooldown = cooldown ?? CooldownGuard('app-lock'),
       _clock = clock ?? DateTime.now;

  final IAppLockStore store;
  final BiometricAuthenticator biometric;
  final PasscodeHasher hasher;
  final CooldownGuard cooldown;
  final Duration graceAfterBackground;
  final DateTime Function() _clock;

  AppLockConfig _config = const AppLockConfig();
  bool _locked = false;
  bool _loaded = false;
  bool _biometricAvailable = false;
  DateTime? _backgroundedAt;

  AppLockConfig get config => _config;
  bool get enabled => _config.enabled;
  bool get biometricEnabled => _config.enabled && _config.biometric;
  bool get biometricAvailable => _biometricAvailable;
  bool get locked => _locked && _config.enabled;
  bool get loaded => _loaded;

  /// Dipanggil saat aplikasi dibuka: bila kunci aktif, mulai dalam keadaan terkunci.
  Future<void> load() async {
    _config = await store.load();
    _biometricAvailable = await biometric.isAvailable();
    if (_config.biometric && !_biometricAvailable) {
      // Sidik jari dihapus dari perangkat → matikan agar tidak menjebak pengguna.
      _config = _config.copyWith(biometric: false);
      await store.save(_config);
    }
    _locked = _config.enabled;
    _loaded = true;
    notifyListeners();
  }

  Future<String?> enable(String passcode) async {
    final problem = validateAppPasscode(passcode);
    if (problem != null) {
      return problem;
    }
    await _writePasscode(passcode, enabled: true);
    _locked = false;
    notifyListeners();
    return null;
  }

  Future<void> _writePasscode(String passcode, {required bool enabled}) async {
    final salt = hasher.newSalt();
    _config = _config.copyWith(
      enabled: enabled,
      salt: salt,
      hash: hasher.hash(passcode, salt),
      rounds: hasher.iterations,
    );
    await store.save(_config);
  }

  bool _matches(String passcode) =>
      _config.enabled &&
      hasher.verify(
        passcode,
        salt: _config.salt,
        expected: _config.hash,
        rounds: _config.rounds,
      );

  /// Verifikasi kata sandi untuk aksi sensitif di Pengaturan (ganti/matikan). Ikut dibatasi.
  UnlockResult verify(String passcode) {
    if (!_config.enabled) {
      return const UnlockResult(UnlockOutcome.notConfigured);
    }
    final gate = cooldown.check();
    if (!gate.allowed) {
      return UnlockResult(UnlockOutcome.coolingDown, gate.remaining);
    }
    if (!_matches(passcode)) {
      return const UnlockResult(UnlockOutcome.wrongPasscode);
    }
    cooldown.reset();
    return const UnlockResult(UnlockOutcome.success);
  }

  Future<UnlockResult> unlockWithPasscode(String passcode) async {
    final result = verify(passcode);
    if (result.outcome == UnlockOutcome.success) {
      _locked = false;
      notifyListeners();
    }
    return result;
  }

  Future<bool> unlockWithBiometric() async {
    if (!biometricEnabled) {
      return false;
    }
    final ok = await biometric.authenticate('Buka BantuSehat');
    if (ok) {
      cooldown.reset();
      _locked = false;
      notifyListeners();
    }
    return ok;
  }

  /// Ganti kata sandi: wajib kata sandi lama yang benar.
  Future<UnlockResult> changePasscode(String current, String next) async {
    final check = verify(current);
    if (check.outcome != UnlockOutcome.success) {
      return check;
    }
    await _writePasscode(next, enabled: true);
    notifyListeners();
    return check;
  }

  Future<UnlockResult> disable(String passcode) async {
    final check = verify(passcode);
    if (check.outcome != UnlockOutcome.success) {
      return check;
    }
    await _clearAll();
    return check;
  }

  /// Aktif/nonaktif sidik jari. Mengaktifkan wajib lolos satu kali pemindaian.
  Future<bool> setBiometric(bool value) async {
    if (!_config.enabled) {
      return false;
    }
    if (value) {
      _biometricAvailable = await biometric.isAvailable();
      if (!_biometricAvailable) {
        return false;
      }
      final passed = await biometric.authenticate(
        'Aktifkan buka kunci dengan sidik jari',
      );
      if (!passed) {
        return false;
      }
    }
    _config = _config.copyWith(biometric: value);
    await store.save(_config);
    notifyListeners();
    return true;
  }

  /// Keluar akun / lupa kata sandi aplikasi: hapus kunci (sesi login yang dilindungi ikut dihapus pemanggil).
  Future<void> reset() => _clearAll();

  Future<void> _clearAll() async {
    await store.clear();
    _config = const AppLockConfig();
    _locked = false;
    cooldown.reset();
    notifyListeners();
  }

  void lockNow() {
    if (!_config.enabled || _locked) return;
    _locked = true;
    notifyListeners();
  }

  void onBackgrounded() => _backgroundedAt = _clock();

  /// Kembali dari latar belakang: kunci bila pergi lebih lama dari masa tenggang
  /// (kamera, pemilih berkas, dan panggilan video tidak langsung mengunci).
  void onResumed() {
    final since = _backgroundedAt;
    _backgroundedAt = null;
    if (since == null) return;
    if (_clock().difference(since) >= graceAfterBackground) lockNow();
  }
}

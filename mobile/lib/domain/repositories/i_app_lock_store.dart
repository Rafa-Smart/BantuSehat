/// Konfigurasi kunci aplikasi. Hanya garam + hash kata sandi yang disimpan.
class AppLockConfig {
  const AppLockConfig({
    this.enabled = false,
    this.biometric = false,
    this.salt = '',
    this.hash = '',
    this.rounds = 0,
  });

  final bool enabled;
  final bool biometric;
  final String salt;
  final String hash;
  final int rounds;

  AppLockConfig copyWith({
    bool? enabled,
    bool? biometric,
    String? salt,
    String? hash,
    int? rounds,
  }) => AppLockConfig(
    enabled: enabled ?? this.enabled,
    biometric: biometric ?? this.biometric,
    salt: salt ?? this.salt,
    hash: hash ?? this.hash,
    rounds: rounds ?? this.rounds,
  );

  Map<String, Object> toJson() => {
    'enabled': enabled,
    'biometric': biometric,
    'salt': salt,
    'hash': hash,
    'rounds': rounds,
  };

  static AppLockConfig fromJson(Object? raw) {
    if (raw is! Map) {
      return const AppLockConfig();
    }
    final salt = raw['salt'];
    final hash = raw['hash'];
    final rounds = raw['rounds'];
    if (salt is! String || hash is! String || rounds is! int) {
      return const AppLockConfig();
    }
    return AppLockConfig(
      enabled: raw['enabled'] == true,
      biometric: raw['biometric'] == true,
      salt: salt,
      hash: hash,
      rounds: rounds,
    );
  }
}

/// Kontrak penyimpanan konfigurasi kunci aplikasi.
abstract interface class IAppLockStore {
  Future<AppLockConfig> load();
  Future<void> save(AppLockConfig config);
  Future<void> clear();
}

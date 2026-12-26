import 'dart:convert';

import '../../domain/repositories/i_app_lock_store.dart';
import '../auth/auth_session_store.dart';

/// Penyimpanan di keystore/keychain lewat saluran aman yang sama dengan sesi login.
class AppLockStore implements IAppLockStore {
  AppLockStore(this._store);

  static const String storageKey = 'healty_app_lock_v1';
  final AuthSessionStore _store;

  @override
  Future<AppLockConfig> load() async {
    try {
      final raw = await _store.read(storageKey);
      if (raw == null || raw.isEmpty) {
        return const AppLockConfig();
      }
      return AppLockConfig.fromJson(jsonDecode(raw));
    } catch (_) {
      return const AppLockConfig();
    }
  }

  @override
  Future<void> save(AppLockConfig config) =>
      _store.write(storageKey, jsonEncode(config.toJson()));

  @override
  Future<void> clear() => _store.delete(storageKey);
}

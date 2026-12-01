import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

import '../auth/auth_session_store_native.dart';
import '../auth/auth_session_store.dart';
import '../../domain/entities/multi_account_session.dart';
import '../../domain/repositories/i_multi_account_vault.dart';

const String vaultStorageKey = 'healty_account_vault_v1';

abstract class IVaultStorage {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
  Future<void> clear();
}

class InMemoryVaultStorage implements IVaultStorage {
  final Map<String, String> _data = {};

  InMemoryVaultStorage([Map<String, String>? initial]) {
    if (initial != null) _data.addAll(initial);
  }

  @override
  Future<String?> read(String key) async => _data[key];

  @override
  Future<void> write(String key, String value) async {
    _data[key] = value;
  }

  @override
  Future<void> delete(String key) async {
    _data.remove(key);
  }

  @override
  Future<void> clear() async {
    _data.clear();
  }
}

class FileVaultStorage implements IVaultStorage {
  File? _file;
  final Map<String, String> _cache = {};
  bool _initialized = false;

  Future<void> _ensureInit() async {
    if (_initialized) return;
    try {
      final dir = await getApplicationSupportDirectory();
      _file = File('${dir.path}/healty_vault.json');
      if (await _file!.exists()) {
        final content = await _file!.readAsString();
        final Map<String, dynamic> decoded = jsonDecode(content);
        for (final entry in decoded.entries) {
          _cache[entry.key] = entry.value.toString();
        }
      }
    } catch (_) {
      // Fallback
    }
    _initialized = true;
  }

  Future<void> _persist() async {
    try {
      if (_file != null) {
        await _file!.writeAsString(jsonEncode(_cache), flush: true);
      }
    } catch (_) {
      // Fallback
    }
  }

  @override
  Future<String?> read(String key) async {
    await _ensureInit();
    return _cache[key];
  }

  @override
  Future<void> write(String key, String value) async {
    await _ensureInit();
    _cache[key] = value;
    await _persist();
  }

  @override
  Future<void> delete(String key) async {
    await _ensureInit();
    _cache.remove(key);
    await _persist();
  }

  @override
  Future<void> clear() async {
    await _ensureInit();
    _cache.clear();
    if (_file != null && await _file!.exists()) await _file!.delete();
  }
}

class SecureVaultStorage implements IVaultStorage {
  static const String _secureRegistryKey = 'healty_account_vault_v1';
  final AuthSessionStore _secureStore;
  final FileVaultStorage _legacyStore;
  bool _migrationChecked = false;
  Future<void>? _migration;

  SecureVaultStorage({
    AuthSessionStore? secureStore,
    FileVaultStorage? legacyStore,
  }) : _secureStore = secureStore ?? createPlatformAuthSessionStore(),
       _legacyStore = legacyStore ?? FileVaultStorage();

  Future<void> _ensureMigrated() {
    final pending = _migration;
    if (pending != null) return pending;
    final migration = _migrateLegacyVault();
    _migration = migration;
    return migration.catchError((Object error) {
      _migration = null;
      throw error;
    });
  }

  Future<void> _migrateLegacyVault() async {
    if (_migrationChecked) return;
    final existing = await _secureStore.read(_secureRegistryKey);
    if (existing == null) {
      final legacy = await _legacyStore.read(vaultStorageKey);
      if (legacy != null && legacy.isNotEmpty) {
        try {
          await _secureStore.write(_secureRegistryKey, legacy);
        } catch (_) {
          // Keep the legacy copy intact so a failed secure migration cannot
          // silently erase the user's saved account sessions.
          rethrow;
        }
      }
    }
    await _legacyStore.clear();
    _migrationChecked = true;
  }

  @override
  Future<String?> read(String key) async {
    await _ensureMigrated();
    return _secureStore.read(key);
  }

  @override
  Future<void> write(String key, String value) async {
    await _ensureMigrated();
    await _secureStore.write(key, value);
  }

  @override
  Future<void> delete(String key) async {
    await _ensureMigrated();
    await _secureStore.delete(key);
  }

  @override
  Future<void> clear() async {
    await _ensureMigrated();
    await _secureStore.delete(_secureRegistryKey);
    await _legacyStore.clear();
  }
}

class MultiAccountVault implements IMultiAccountVault {
  final IVaultStorage _storage;
  String? _ownerUserId;

  MultiAccountVault({IVaultStorage? storage})
    : _storage = storage ?? SecureVaultStorage();

  @override
  String? get ownerUserId => _ownerUserId;

  @override
  void setOwner(String? ownerUserId) {
    final normalized = ownerUserId?.trim();
    _ownerUserId = (normalized != null && normalized.isNotEmpty)
        ? normalized
        : null;
  }

  String get _resolvedKey => _ownerUserId != null
      ? '${vaultStorageKey}_$_ownerUserId'
      : vaultStorageKey;

  @override
  Future<MultiAccountRegistry> loadRegistry() async {
    try {
      final raw = await _storage.read(_resolvedKey);
      if (raw == null || raw.isEmpty) {
        return MultiAccountRegistry.empty();
      }
      final decoded = jsonDecode(raw) as Map<String, dynamic>;
      return MultiAccountRegistry.fromJson(decoded);
    } catch (_) {
      return MultiAccountRegistry.empty();
    }
  }

  @override
  Future<void> saveRegistry(MultiAccountRegistry registry) async {
    final raw = jsonEncode(registry.toJson());
    await _storage.write(_resolvedKey, raw);
  }

  @override
  Future<StoredAccountSession?> getActiveSession() async {
    final registry = await loadRegistry();
    return registry.getActiveAccount();
  }

  @override
  Future<void> addAccount(
    StoredAccountSession session, {
    bool setActive = true,
  }) async {
    final current = await loadRegistry();
    final updated = current.upsertAccount(session, setActive: setActive);
    await saveRegistry(updated);
  }

  @override
  Future<void> removeAccount(String userId) async {
    final current = await loadRegistry();
    final updated = current.removeAccount(userId);
    await saveRegistry(updated);
  }

  @override
  Future<void> clearAll() async {
    try {
      await _storage.delete(_resolvedKey);
    } catch (_) {
      // Fallback
    }
  }
}

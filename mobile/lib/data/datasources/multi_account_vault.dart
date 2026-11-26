import 'dart:convert';
import 'dart:io';
import 'package:path_provider/path_provider.dart';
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
    await _persist();
  }
}

class MultiAccountVault implements IMultiAccountVault {
  final IVaultStorage _storage;

  MultiAccountVault({IVaultStorage? storage})
      : _storage = storage ?? FileVaultStorage();

  @override
  Future<MultiAccountRegistry> loadRegistry() async {
    try {
      final raw = await _storage.read(vaultStorageKey);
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
    try {
      final raw = jsonEncode(registry.toJson());
      await _storage.write(vaultStorageKey, raw);
    } catch (_) {
      // Fallback
    }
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
      await _storage.delete(vaultStorageKey);
    } catch (_) {
      // Fallback
    }
  }
}

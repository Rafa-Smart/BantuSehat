abstract interface class AuthSessionStore {
  Future<String?> read(String key);
  Future<void> write(String key, String value);
  Future<void> delete(String key);
}

/// Injectable store for deterministic repository tests and non-device previews.
class MemoryAuthSessionStore implements AuthSessionStore {
  final Map<String, String> _values;

  MemoryAuthSessionStore([Map<String, String>? values])
    : _values = values ?? <String, String>{};

  @override
  Future<String?> read(String key) async => _values[key];

  @override
  Future<void> write(String key, String value) async {
    _values[key] = value;
  }

  @override
  Future<void> delete(String key) async {
    _values.remove(key);
  }
}

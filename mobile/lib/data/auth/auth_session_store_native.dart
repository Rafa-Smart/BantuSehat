import 'dart:io';

import 'package:flutter/services.dart';

import 'auth_session_store.dart';

class SecureAuthSessionStore implements AuthSessionStore {
  static const MethodChannel _channel = MethodChannel(
    'id.healty.mobile/auth_secure_storage',
  );

  @override
  Future<String?> read(String key) =>
      _channel.invokeMethod<String>('read', {'key': key});

  @override
  Future<void> write(String key, String value) =>
      _channel.invokeMethod<void>('write', {'key': key, 'value': value});

  @override
  Future<void> delete(String key) =>
      _channel.invokeMethod<void>('delete', {'key': key});
}

AuthSessionStore createPlatformAuthSessionStore() =>
    Platform.isAndroid || Platform.isIOS
    ? SecureAuthSessionStore()
    : MemoryAuthSessionStore();

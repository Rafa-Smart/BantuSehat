import 'dart:convert';
import 'dart:io';

import 'package:path_provider/path_provider.dart';

import '../../domain/repositories/i_consent_acceptance_cache.dart';

/// Berkas kecil di direktori dokumen aplikasi: `{userId: {v, at}}`. Tidak memuat data medis.
class FileConsentAcceptanceCache implements IConsentAcceptanceCache {
  static const _fileName = 'bantusehat_consent_ok_v1.json';

  Future<File> _file() async {
    final dir = await getApplicationDocumentsDirectory();
    return File('${dir.path}/$_fileName');
  }

  Future<Map<String, dynamic>> _readAll() async {
    try {
      final file = await _file();
      if (!await file.exists()) return {};
      final decoded = jsonDecode(await file.readAsString());
      return decoded is Map<String, dynamic> ? decoded : {};
    } catch (_) {
      return {};
    }
  }

  Future<void> _writeAll(Map<String, dynamic> data) async {
    try {
      await (await _file()).writeAsString(jsonEncode(data), flush: true);
    } catch (_) {
      // Cache gagal ditulis: startup berikutnya cukup menunggu server.
    }
  }

  @override
  Future<({String noticeVersion, String? acceptedAt})?> read(
    String userId,
  ) async {
    final entry = (await _readAll())[userId];
    if (entry is! Map || entry['v'] is! String) return null;
    final at = entry['at'];
    return (
      noticeVersion: entry['v'] as String,
      acceptedAt: at is String ? at : null,
    );
  }

  @override
  Future<void> remember(
    String userId,
    String noticeVersion,
    String? acceptedAt,
  ) async {
    final data = await _readAll();
    data[userId] = {'v': noticeVersion, 'at': acceptedAt};
    await _writeAll(data);
  }

  @override
  Future<void> forget(String userId) async {
    final data = await _readAll();
    if (data.remove(userId) != null) await _writeAll(data);
  }
}

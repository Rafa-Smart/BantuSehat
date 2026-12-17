import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:path_provider/path_provider.dart';

import '../../domain/entities/clinical_journey.dart';
import '../../domain/repositories/i_journey_storage_repository.dart';

/// Menyimpan perjalanan klinis sebagai berkas JSON di direktori dukungan aplikasi.
/// Satu berkas per akun. Kegagalan I/O tidak menghentikan alur: perjalanan
/// tetap hidup di memori sesi ini (paritas degradasi web bila storage diblokir).
class JourneyStorageRepositoryImpl implements IJourneyStorageRepository {
  Future<File> _fileFor(String userId) async {
    final dir = await getApplicationSupportDirectory();
    final safeId = userId.replaceAll(RegExp(r'[^A-Za-z0-9_-]'), '_');
    return File('${dir.path}/active_journey_$safeId.json');
  }

  @override
  Future<ClinicalJourney?> read(String userId) async {
    try {
      final file = await _fileFor(userId);
      if (!await file.exists()) return null;
      final decoded = jsonDecode(await file.readAsString());
      if (decoded is! Map<String, dynamic>) return null;
      final journey = ClinicalJourney.fromJson(decoded);
      if (journey.isExpired()) {
        await file.delete();
        return null;
      }
      return journey;
    } catch (e) {
      debugPrint('Gagal membaca perjalanan klinis: $e');
      return null;
    }
  }

  @override
  Future<void> write(String userId, ClinicalJourney journey) async {
    try {
      final file = await _fileFor(userId);
      await file.writeAsString(jsonEncode(journey.toJson()), flush: true);
    } catch (e) {
      debugPrint('Gagal menyimpan perjalanan klinis: $e');
    }
  }

  @override
  Future<void> clear(String userId) async {
    try {
      final file = await _fileFor(userId);
      if (await file.exists()) await file.delete();
    } catch (e) {
      debugPrint('Gagal menghapus perjalanan klinis: $e');
    }
  }
}

import 'dart:io';

import 'package:path_provider/path_provider.dart';

import '../../domain/repositories/i_scan_profile_preference_repository.dart';

class ScanProfilePreferenceRepositoryImpl
    implements IScanProfilePreferenceRepository {
  static const _fileName = 'bantusehat_scan_include_profile_v1.flag';

  Future<File> _flagFile() async {
    final dir = await getApplicationDocumentsDirectory();
    return File('${dir.path}/$_fileName');
  }

  @override
  Future<bool> getIncludeProfile() async {
    try {
      final file = await _flagFile();
      if (!await file.exists()) return false;
      return (await file.readAsString()).trim() == 'true';
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> setIncludeProfile(bool value) async {
    try {
      final file = await _flagFile();
      await file.writeAsString(value ? 'true' : 'false', flush: true);
    } catch (_) {
      // Non-fatal: preferensi tetap berlaku untuk sesi ini.
    }
  }
}

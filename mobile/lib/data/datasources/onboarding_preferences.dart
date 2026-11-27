import 'dart:io';

import 'package:path_provider/path_provider.dart';

abstract interface class IOnboardingPreferences {
  Future<bool> hasCompletedOnboarding();
  Future<void> markOnboardingCompleted();
}

class FileOnboardingPreferences implements IOnboardingPreferences {
  static const _fileName = 'bantusehat_onboarding_v1.flag';

  Future<File> _flagFile() async {
    final dir = await getApplicationDocumentsDirectory();
    return File('${dir.path}/$_fileName');
  }

  @override
  Future<bool> hasCompletedOnboarding() async {
    try {
      final file = await _flagFile();
      if (!await file.exists()) return false;
      final content = (await file.readAsString()).trim();
      return content == 'done';
    } catch (_) {
      return false;
    }
  }

  @override
  Future<void> markOnboardingCompleted() async {
    try {
      final file = await _flagFile();
      await file.writeAsString('done', flush: true);
    } catch (_) {
      // Non-fatal if storage is temporarily unavailable.
    }
  }
}

class InMemoryOnboardingPreferences implements IOnboardingPreferences {
  bool completed;

  InMemoryOnboardingPreferences({this.completed = false});

  @override
  Future<bool> hasCompletedOnboarding() async => completed;

  @override
  Future<void> markOnboardingCompleted() async {
    completed = true;
  }
}

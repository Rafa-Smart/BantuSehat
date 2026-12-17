import 'package:flutter/material.dart';

import '../../../domain/entities/clinical_journey.dart';
import '../../screens/screening_result_screen.dart';
import '../../state/healty_app_state.dart';

enum _ScreeningConflictChoice { resume, startNew }

typedef OpenInterview = void Function(
  BuildContext context,
  String moduleId,
  String title, {
  String? moduleVersion,
});

Future<void> openCatalogInterview({
  required BuildContext context,
  required HealtyAppState appState,
  required JourneyScreeningContext? existing,
  required String modId,
  required String fullTitle,
  required String? moduleVersion,
  required OpenInterview onOpenScreening,
}) async {
  if (existing == null || existing.moduleId == modId) {
    onOpenScreening(context, modId, fullTitle, moduleVersion: moduleVersion);
    return;
  }
  final choice = await showDialog<_ScreeningConflictChoice>(
    context: context,
    builder: (dialogContext) => AlertDialog(
      title: const Text('Perjalanan klinis masih aktif'),
      content: Text(
        'Anda masih memiliki perjalanan aktif: ${existing.moduleTitle}.\n\n'
        'Apakah Anda ingin melanjutkan hasil sebelumnya atau memulai skrining baru untuk $fullTitle?',
      ),
      actions: [
        TextButton(
          onPressed: () =>
              Navigator.pop(dialogContext, _ScreeningConflictChoice.resume),
          child: const Text('Lanjutkan Sebelumnya'),
        ),
        FilledButton(
          onPressed: () =>
              Navigator.pop(dialogContext, _ScreeningConflictChoice.startNew),
          child: const Text('Mulai Skrining Baru'),
        ),
      ],
    ),
  );
  if (!context.mounted || choice == null) return;
  switch (choice) {
    case _ScreeningConflictChoice.resume:
      final recordId = existing.recordId;
      if (recordId != null) {
        await openScreeningRecordResult(context, appState, recordId);
      } else {
        onOpenScreening(context, existing.moduleId, existing.moduleTitle);
      }
    case _ScreeningConflictChoice.startNew:
      onOpenScreening(context, modId, fullTitle, moduleVersion: moduleVersion);
  }
}

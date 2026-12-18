import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/clinical_journey.dart';
import '../../state/healty_app_state.dart';
import '../save_to_soap_sheet.dart';

/// Detail ringkas konteks klinis dengan aksi: simpan data asli ke SOAP atau lanjut ke Chat AI.
Future<void> showJourneyContextSheet(
  BuildContext context,
  HealtyAppState appState,
) {
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (sheetContext) => SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
        child: SingleChildScrollView(
          child: _JourneyContextDetail(
            journey: appState.activeJourney,
            onOpenRecord: (id) =>
                openSavedSoapInApp(sheetContext, appState, id),
            onSoapSaved: appState.linkSoapRecordToJourney,
            onContinueToChat: () {
              Navigator.of(sheetContext).pop();
              appState.setTabIndex(1);
            },
          ),
        ),
      ),
    ),
  );
}

class _JourneyContextDetail extends StatelessWidget {
  const _JourneyContextDetail({
    required this.journey,
    required this.onOpenRecord,
    required this.onSoapSaved,
    required this.onContinueToChat,
  });

  final ClinicalJourney? journey;
  final void Function(String recordId) onOpenRecord;
  final void Function(String recordId) onSoapSaved;
  final VoidCallback onContinueToChat;

  @override
  Widget build(BuildContext context) {
    final current = journey;
    if (current == null) {
      return const Text('Belum ada konteks klinis aktif.');
    }
    final sources = current.toSoapSources();
    final screening = current.screening;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      mainAxisSize: MainAxisSize.min,
      children: [
        Text('Konteks klinis aktif', style: AppTypography.titleLarge),
        const SizedBox(height: 12),
        if (screening != null) ...[
          Text(
            'Skrining ${screening.moduleTitle}',
            style: AppTypography.titleMedium,
          ),
          const SizedBox(height: 4),
          Text(
            'Tingkat risiko: ${screening.riskLevel} (skor ${screening.score})',
            style: AppTypography.bodySmall,
          ),
          const SizedBox(height: 4),
          Text(screening.summaryHighlight, style: AppTypography.bodySmall),
          const SizedBox(height: 12),
        ],
        if (current.scans.isNotEmpty) ...[
          Text('Pemindaian', style: AppTypography.titleMedium),
          const SizedBox(height: 4),
          for (final scan in current.scans)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text(
                '${scan.tab.toUpperCase()}: ${scan.label}',
                style: AppTypography.bodySmall,
              ),
            ),
          const SizedBox(height: 12),
        ],
        Text(
          sources.isEmpty
              ? 'Hasil ini belum punya rekam tersimpan, jadi belum bisa dimasukkan ke SOAP. Lanjutkan ke Chat AI untuk membahasnya.'
              : 'SOAP akan memakai data asli dari rekam yang tersimpan, bukan hanya ringkasan ini.',
          style: AppTypography.bodySmall,
        ),
        const SizedBox(height: 14),
        if (!sources.isEmpty)
          SaveToSoapButton(
            secondary: true,
            label: 'Simpan konteks ke SOAP',
            sources: sources,
            onOpenRecord: onOpenRecord,
            onSaved: onSoapSaved,
          ),
        const SizedBox(height: 8),
        FilledButton.icon(
          onPressed: onContinueToChat,
          icon: const Icon(Icons.chat_bubble_outline_rounded),
          label: const Text('Lanjutkan ke Chat AI'),
        ),
      ],
    );
  }
}

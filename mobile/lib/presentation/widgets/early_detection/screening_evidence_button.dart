import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/services/early_detection/screening_evidence.dart';
import '../evidence/evidence_bottom_sheet.dart';
import '../evidence/evidence_sheet_content.dart';

export '../../../domain/services/early_detection/screening_evidence.dart'
    show EvidenceTopic;

class ScreeningEvidenceButton extends StatelessWidget {
  const ScreeningEvidenceButton(this.topic, {super.key, this.moduleTitle});

  const ScreeningEvidenceButton.overview({super.key})
    : topic = null,
      moduleTitle = null;

  final EvidenceTopic? topic;
  final String? moduleTitle;

  @override
  Widget build(BuildContext context) => EvidenceButton(
    tooltip: moduleTitle == null
        ? 'Metode dan sumber'
        : 'Metode dan sumber ${moduleTitle!}',
    sheetBuilder: (_) => _ScreeningEvidenceSheet(topic: topic),
  );
}

class _ScreeningEvidenceSheet extends StatefulWidget {
  const _ScreeningEvidenceSheet({required this.topic});

  final EvidenceTopic? topic;

  @override
  State<_ScreeningEvidenceSheet> createState() =>
      _ScreeningEvidenceSheetState();
}

class _ScreeningEvidenceSheetState extends State<_ScreeningEvidenceSheet> {
  late EvidenceTopic? _selected = widget.topic;

  @override
  Widget build(BuildContext context) => EvidenceBottomSheet(
    content: (controller) {
      final selected = _selected;
      if (selected == null) {
        return [
          Text(
            'Metode dan sumber Deteksi Dini',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 8),
          for (final topic in EvidenceTopic.values)
            ListTile(
              contentPadding: EdgeInsets.zero,
              title: Text(screeningEvidence(topic).title),
              trailing: const Icon(Icons.chevron_right_rounded),
              onTap: () => _select(topic, controller),
            ),
        ];
      }

      return [
        if (widget.topic == null)
          Align(
            alignment: Alignment.centerLeft,
            child: TextButton.icon(
              onPressed: () => _select(null, controller),
              icon: const Icon(Icons.arrow_back_rounded),
              label: const Text('Daftar metode'),
            ),
          ),
        ..._details(screeningEvidence(selected)),
      ];
    },
  );

  void _select(EvidenceTopic? topic, ScrollController controller) {
    controller.jumpTo(0);
    setState(() => _selected = topic);
  }

  List<Widget> _details(ScreeningEvidence evidence) => [
    Text(evidence.title, style: AppTypography.titleLarge),
    const SizedBox(height: 16),
    EvidenceSection(
      title: 'Kenapa metode ini dipakai',
      text: evidence.rationale,
    ),
    EvidenceSection(title: 'Data yang dipakai', text: evidence.data),
    EvidenceSection(
      title: 'Batas hasil di BantuSehat',
      text: evidence.limitations,
    ),
    Text('Rujukan dan temuan', style: AppTypography.titleMedium),
    const SizedBox(height: 8),
    for (final source in evidence.sources)
      EvidenceSourceTile(
        title: source.name,
        summary: source.finding,
        href: source.url,
      ),
  ];
}

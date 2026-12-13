import 'package:flutter/material.dart';

import '../../domain/entities/scan_explanation_entity.dart';

const _sourceLabels = {
  'ai': 'Jawaban AI',
  'aturan': 'Aturan sistem',
  'pasien': 'Isian Anda',
  'profil': 'Profil Anda',
};

/// Penjelasan hasil yang deskriptif; tiap butir diberi label sumber (AI, aturan, isian Anda, profil).
class ScanExplanationPanel extends StatelessWidget {
  const ScanExplanationPanel({super.key, required this.explanation});

  final ScanExplanationEntity? explanation;

  @override
  Widget build(BuildContext context) {
    final data = explanation;
    if (data == null) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Container(
      padding: const EdgeInsets.all(12),
      margin: const EdgeInsets.symmetric(vertical: 8),
      decoration: BoxDecoration(
        border: Border.all(color: theme.colorScheme.outlineVariant),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text('Penjelasan hasil', style: theme.textTheme.titleSmall),
          if (data.notice.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(data.notice, style: theme.textTheme.bodySmall),
          ],
          for (final section in data.sections) ...[
            const SizedBox(height: 12),
            Text(
              section.title,
              style: theme.textTheme.labelLarge?.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            for (final item in section.items)
              Padding(
                padding: const EdgeInsets.only(top: 6),
                child: Text.rich(
                  TextSpan(
                    style: theme.textTheme.bodySmall,
                    children: [
                      TextSpan(
                        text: '[${_sourceLabels[item.source] ?? item.source}] ',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      TextSpan(text: item.text),
                    ],
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/services/soap_narrative_blocks.dart';

/// Satu bagian SOAP (S/O/A/P): butir dengan arti dan langkah, atau teks biasa bila bukan format butir.
class SoapNarrativeSection extends StatelessWidget {
  const SoapNarrativeSection({super.key, required this.title, required this.text});

  final String title;
  final String text;

  @override
  Widget build(BuildContext context) {
    final groups = parseNarrativeBlocks(text);
    final structured = groups.any(
      (g) => g.heading != null || g.items.length > 1 || g.items.any((i) => i.meaning != null || i.step != null),
    );
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(color: AppColors.sky100, borderRadius: BorderRadius.circular(12)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(title, style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700, color: AppColors.navy900)),
          const SizedBox(height: 6),
          if (!structured) Text(text) else ..._groups(groups),
        ],
      ),
    );
  }

  List<Widget> _groups(List<NarrativeGroup> groups) => [
    for (final g in groups) ...[
      if (g.heading != null)
        Padding(
          padding: const EdgeInsets.only(top: 4, bottom: 4),
          child: Text(g.heading!.toUpperCase(), style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700)),
        ),
      for (final item in g.items) _item(item),
    ],
  ];

  Widget _item(NarrativeItem item) => Container(
    width: double.infinity,
    margin: const EdgeInsets.only(bottom: 6),
    padding: const EdgeInsets.all(8),
    decoration: BoxDecoration(color: Colors.white, borderRadius: BorderRadius.circular(8)),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(item.text, style: const TextStyle(fontWeight: FontWeight.w600)),
        if (item.meaning != null) _labelled('Artinya: ', item.meaning!, const Color(0xFF0369A1)),
        if (item.step != null) _labelled('Langkah: ', item.step!, const Color(0xFF047857)),
      ],
    ),
  );

  Widget _labelled(String label, String body, Color color) => Padding(
    padding: const EdgeInsets.only(top: 2),
    child: Text.rich(
      TextSpan(children: [
        TextSpan(text: label, style: TextStyle(fontWeight: FontWeight.w700, color: color)),
        TextSpan(text: body),
      ]),
    ),
  );
}

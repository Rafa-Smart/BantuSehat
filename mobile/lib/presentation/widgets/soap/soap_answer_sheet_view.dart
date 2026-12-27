import 'dart:convert';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import '../../../domain/services/early_detection/answer_image.dart';
import '../../../domain/services/early_detection/answer_tone.dart';
import '../../../domain/services/early_detection/replay_sheet.dart';
import '../../early_detection/answer_tone_player.dart';
import 'soap_replay_player.dart';

/// Rincian butir tes. Tertutup untuk pasien; dokter selalu menerima versi penuh lewat ekspor dan salin.
class SoapAnswerSheetView extends StatelessWidget {
  const SoapAnswerSheetView({
    super.key,
    required this.sections,
    this.initiallyExpanded = false,
  });

  final List<SoapAnswerSectionEntity> sections;

  /// Terbuka sejak awal (tampilan dokter).
  final bool initiallyExpanded;

  @override
  Widget build(BuildContext context) {
    if (sections.isEmpty) return const SizedBox.shrink();
    final tables = [
      for (final s in sections)
        if (!isReplaySection(s.title)) s,
    ];
    final replays = [
      for (final s in sections)
        if (isReplaySection(s.title)) s,
    ];
    final total = tables.fold<int>(0, (sum, s) => sum + s.rows.length);
    return Theme(
      data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
      child: ExpansionTile(
        key: const Key('soap-answer-sheet'),
        initiallyExpanded: initiallyExpanded,
        tilePadding: EdgeInsets.zero,
        childrenPadding: EdgeInsets.zero,
        title: Text(
          'Lihat rincian jawaban ($total butir)',
          style: AppTypography.bodySmall.copyWith(
            color: AppColors.sky600,
            fontWeight: FontWeight.w800,
          ),
        ),
        children: [
          for (final s in tables) _SheetTable(section: s),
          for (final s in replays) SoapReplayPlayer(section: s),
        ],
      ),
    );
  }
}

class _SheetTable extends StatelessWidget {
  const _SheetTable({required this.section});

  final SoapAnswerSectionEntity section;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            section.title,
            style: AppTypography.caption.copyWith(fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 4),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Table(
              defaultColumnWidth: const IntrinsicColumnWidth(),
              border: TableBorder.all(color: AppColors.sky200),
              children: [
                _row(section.columns, header: true),
                for (final r in section.rows) _row(r),
              ],
            ),
          ),
        ],
      ),
    );
  }

  TableRow _row(List<String> cells, {bool header = false}) {
    final last = section.columns.length - 1;
    return TableRow(
      decoration: header ? const BoxDecoration(color: AppColors.sky100) : null,
      children: [
        for (var i = 0; i < cells.length; i++)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
            child: isAnswerImage(cells[i])
                ? _thumbnail(cells[i])
                : parseToneCell(cells[i]) != null
                ? _toneButton(parseToneCell(cells[i])!)
                : Text(
                    cells[i],
                    style: AppTypography.caption.copyWith(
                      fontWeight: header || i == last ? FontWeight.w800 : null,
                      color: !header && i == last
                          ? _verdictColor(cells[i])
                          : null,
                    ),
                  ),
          ),
      ],
    );
  }

  Widget _toneButton(AnswerTone tone) => TextButton.icon(
    onPressed: () => playAnswerTone(tone),
    icon: const Icon(Icons.play_arrow_rounded, size: 18),
    label: Text(tone.label, style: AppTypography.caption),
    style: TextButton.styleFrom(
      visualDensity: VisualDensity.compact,
      padding: const EdgeInsets.symmetric(horizontal: 6),
    ),
  );

  Widget _thumbnail(String cell) => Image.memory(
    base64Decode(cell.substring(cell.indexOf(',') + 1)),
    width: 96,
    height: 96,
    gaplessPlayback: true,
    errorBuilder: (_, _, _) => const SizedBox(width: 96, height: 96),
  );

  Color? _verdictColor(String value) => switch (value) {
    'Benar' => AppColors.triageGreen,
    'Salah' => AppColors.rose500,
    _ => null,
  };
}

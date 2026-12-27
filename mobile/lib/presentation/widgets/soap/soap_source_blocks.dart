import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import '../patient_scan_summary_card.dart';
import 'soap_answer_sheet_view.dart';

/// Label sumber catatan untuk lencana di bagian Keluhan.
String soapSourceLabel(String kind) => switch (kind) {
  'interview' => 'Dari wawancara AI',
  'detection' => 'Dari deteksi dini',
  'scan' => 'Dari pindai',
  'mixed' => 'Dari beberapa sumber',
  'manual' => 'Ditulis sendiri',
  _ => '',
};

class SoapSourceBadge extends StatelessWidget {
  const SoapSourceBadge({super.key, required this.kind});

  final String kind;

  @override
  Widget build(BuildContext context) {
    final label = soapSourceLabel(kind);
    if (label.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 6),
      child: Chip(
        label: Text(label),
        visualDensity: VisualDensity.compact,
        side: const BorderSide(color: AppColors.sky200),
      ),
    );
  }
}

/// Kotak info (alasan bagian kosong, keluhan belum diisi).
class SoapNoticeBox extends StatelessWidget {
  const SoapNoticeBox({super.key, required this.text});

  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.symmetric(vertical: 6),
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: AppColors.sky200.withValues(alpha: 0.25),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(text, style: AppTypography.bodySmall),
    );
  }
}

/// Pertanyaan yang diajukan dan jawaban pasien, agar dokter bisa membacanya.
class SoapQaList extends StatelessWidget {
  const SoapQaList({super.key, required this.items});

  final List<SoapQaEntity> items;

  @override
  Widget build(BuildContext context) {
    if (items.isEmpty) return const SizedBox.shrink();
    return Column(
      key: const Key('soap-qa-list'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 8),
        Text('Pertanyaan dan jawaban', style: AppTypography.titleMedium),
        for (var i = 0; i < items.length; i++)
          Padding(
            padding: const EdgeInsets.only(top: 6),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${i + 1}. ${items[i].question}',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.w700,
                  ),
                ),
                Text(
                  items[i].answer.isEmpty ? '—' : items[i].answer,
                  style: AppTypography.bodySmall,
                ),
              ],
            ),
          ),
      ],
    );
  }
}

String soapExamStatusLabel(String status) => switch (status) {
  'normal' => 'Normal',
  'perhatian' => 'Perlu perhatian',
  'segera' => 'Segera',
  _ => 'Info',
};

Color soapExamStatusColor(String status) => switch (status) {
  'normal' => AppColors.triageGreen,
  'perhatian' => AppColors.triageYellow,
  'segera' => AppColors.rose500,
  _ => AppColors.sky500,
};

/// Hasil pemeriksaan terstruktur: satu kartu per tes, lengkap dengan nilai.
class SoapExamCards extends StatelessWidget {
  const SoapExamCards({
    super.key,
    required this.exams,
    this.expandSheets = false,
  });

  final List<SoapExamEntity> exams;

  /// Rincian jawaban langsung terbuka (tampilan dokter).
  final bool expandSheets;

  @override
  Widget build(BuildContext context) {
    if (exams.isEmpty) return const SizedBox.shrink();
    return Column(
      key: const Key('soap-exam-cards'),
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final exam in exams)
          _ExamCard(exam: exam, expandSheet: expandSheets),
      ],
    );
  }
}

class _ExamCard extends StatelessWidget {
  const _ExamCard({required this.exam, required this.expandSheet});

  final SoapExamEntity exam;
  final bool expandSheet;

  List<Widget> _details() => [
    for (final line in exam.lines)
      Text('• $line', style: AppTypography.bodySmall),
    if (exam.metrics.isNotEmpty) const SizedBox(height: 6),
    for (final metric in exam.metrics)
      Row(
        children: [
          Expanded(child: Text(metric.label, style: AppTypography.caption)),
          Text(
            metric.value,
            style: AppTypography.bodySmall.copyWith(
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
  ];

  @override
  Widget build(BuildContext context) {
    final color = soapExamStatusColor(exam.status);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: color.withValues(alpha: 0.5)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(exam.title, style: AppTypography.titleMedium),
              ),
              Text(
                soapExamStatusLabel(exam.status),
                style: AppTypography.caption.copyWith(
                  color: color,
                  fontWeight: FontWeight.w800,
                ),
              ),
            ],
          ),
          if (exam.imageUrl.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 10),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: Image.network(
                  exam.imageUrl,
                  key: const Key('soap-exam-photo'),
                  height: 220,
                  width: double.infinity,
                  fit: BoxFit.contain,
                  errorBuilder: (_, _, _) => const SizedBox.shrink(),
                ),
              ),
            ),
          if (exam.labRows.isNotEmpty) _LabRowsTable(rows: exam.labRows),
          if (exam.plain != null) ...[
            const SizedBox(height: 10),
            PatientScanSummaryCard(summary: exam.plain!),
            Theme(
              data: Theme.of(context)
                  .copyWith(dividerColor: Colors.transparent),
              child: ExpansionTile(
                tilePadding: EdgeInsets.zero,
                title: Text(
                  'Data pemeriksaan (untuk dokter)',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: _details(),
                  ),
                ],
              ),
            ),
          ] else
            ..._details(),
          SoapAnswerSheetView(
            sections: exam.answerSheet,
            initiallyExpanded: expandSheet,
          ),
        ],
      ),
    );
  }
}

/// Tabel hasil lab per parameter: nama, hasil, batas normal, dan keterangan berwarna.
class _LabRowsTable extends StatelessWidget {
  const _LabRowsTable({required this.rows});

  final List<SoapLabRowEntity> rows;

  Color _color(String level) => switch (level) {
    'segera' => const Color(0xFFE11D48),
    'perhatian' => const Color(0xFFD97706),
    'normal' => const Color(0xFF059669),
    _ => AppColors.textMuted,
  };

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: 10),
      child: Column(
        key: const Key('soap-lab-rows'),
        children: [
          for (final r in rows)
            Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 6),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: _color(r.level).withValues(alpha: 0.4),
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          r.name,
                          style: AppTypography.bodyMedium.copyWith(
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ),
                      Text(
                        r.statusLabel,
                        style: AppTypography.caption.copyWith(
                          color: _color(r.level),
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Hasil: ${r.value.isEmpty ? '-' : '${r.value} ${r.unit}'.trim()}',
                    style: AppTypography.bodySmall,
                  ),
                  Text(
                    'Batas normal: ${r.ref.isEmpty ? 'tidak tercantum' : '${r.ref} ${r.unit}'.trim()}',
                    style: AppTypography.caption,
                  ),
                ],
              ),
            ),
        ],
      ),
    );
  }
}

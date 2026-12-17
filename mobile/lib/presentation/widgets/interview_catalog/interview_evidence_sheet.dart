import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/interview_evidence.dart';
import '../evidence/evidence_bottom_sheet.dart';
import '../evidence/evidence_sheet_content.dart';

class InterviewEvidenceSheet extends StatefulWidget {
  const InterviewEvidenceSheet({
    super.key,
    this.moduleId,
    this.moduleTitle,
    this.moduleVersion,
    this.whyAsked,
  });

  final String? moduleId;
  final String? moduleTitle;
  final String? moduleVersion;
  final String? whyAsked;

  @override
  State<InterviewEvidenceSheet> createState() => _InterviewEvidenceSheetState();
}

class _InterviewEvidenceSheetState extends State<InterviewEvidenceSheet> {
  late final _catalog = ServiceLocator.interviewEvidence.load();
  late String? _selectedId = widget.moduleId;

  @override
  Widget build(BuildContext context) => FutureBuilder(
    future: _catalog,
    builder: (context, snapshot) => EvidenceBottomSheet(
      content: (controller) {
        final catalog = snapshot.data;
        if (catalog != null && _selectedId == null) {
          return _overview(catalog, controller);
        }
        final evidence = catalog?[_selectedId];
        final whyAsked = widget.whyAsked?.trim();
        return [
          if (widget.moduleId == null && evidence != null)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () => _select(null, controller),
                icon: const Icon(Icons.arrow_back_rounded),
                label: const Text('Daftar wawancara'),
              ),
            ),
          Text(
            widget.moduleTitle ?? evidence?.title ?? 'Dasar Wawancara AI',
            style: AppTypography.titleLarge,
          ),
          const SizedBox(height: 16),
          if (whyAsked != null && whyAsked.isNotEmpty)
            EvidenceSection(
              title: 'Mengapa pertanyaan ini muncul',
              text: whyAsked,
            ),
          if (snapshot.hasError)
            const Text('Rujukan belum bisa dimuat.')
          else if (catalog == null)
            const ContentSkeleton(
              layout: SkeletonLayout.document,
              count: 2,
              label: 'Memuat rujukan wawancara',
            )
          else if (evidence == null)
            const Text('Ringkasan rujukan untuk modul ini belum tersedia.')
          else
            ..._details(evidence),
        ];
      },
    ),
  );

  void _select(String? id, ScrollController controller) {
    controller.jumpTo(0);
    setState(() => _selectedId = id);
  }

  List<Widget> _overview(
    Map<String, InterviewEvidence> catalog,
    ScrollController controller,
  ) {
    final entries = catalog.entries.toList()
      ..sort((a, b) => a.value.title.compareTo(b.value.title));
    return [
      Text('Dasar Wawancara AI', style: AppTypography.titleLarge),
      const SizedBox(height: 12),
      const EvidenceSection(
        title: 'Cara membaca rujukan',
        text: 'Panduan klinis membantu memilih gejala dan tanda bahaya yang perlu ditanyakan. Studi instrumen menjelaskan cara kuesioner asli diuji pada populasi tertentu.',
      ),
      Text(
        '${entries.length} modul yang ditinjau',
        style: AppTypography.titleMedium,
      ),
      for (final entry in entries)
        ListTile(
          contentPadding: EdgeInsets.zero,
          title: Text(entry.value.title),
          trailing: const Icon(Icons.chevron_right_rounded),
          onTap: () => _select(entry.key, controller),
        ),
    ];
  }

  List<Widget> _details(InterviewEvidence evidence) {
    final moduleVersion = widget.moduleVersion?.trim();
    return [
      Text(
        '${evidence.basis} · Versi rujukan ${evidence.version}',
        style: AppTypography.caption,
      ),
      const SizedBox(height: 12),
      if (moduleVersion != null &&
          moduleVersion.isNotEmpty &&
          moduleVersion != evidence.version)
        EvidenceSection(
          title: 'Versi modul berbeda',
          text:
              'Versi modul yang tercatat adalah $moduleVersion. Ringkasan ini merujuk versi ${evidence.version}.',
        )
      else if (widget.moduleId != null &&
          (moduleVersion == null || moduleVersion.isEmpty))
        const Padding(
          padding: EdgeInsets.only(bottom: 16),
          child: Text(
            'Versi modul tidak tersedia. Ringkasan ini merujuk versi katalog yang ditinjau.',
          ),
        ),
      EvidenceSection(title: 'Data yang ditanyakan', text: evidence.inputs),
      EvidenceSection(
        title: 'Mengapa data ini dipakai',
        text: evidence.rationale,
      ),
      EvidenceSection(title: 'Batas interpretasi', text: evidence.limit),
      Text('Rujukan dan temuan', style: AppTypography.titleMedium),
      for (final source in evidence.sources)
        EvidenceSourceTile(
          title: source.title,
          summary: source.summary,
          href: source.href,
          type: source.type,
        ),
      const Divider(),
      Text(
        'Rujukan menjelaskan dasar pertanyaan. Akurasi skor BantuSehat sebagai diagnosis belum divalidasi oleh rujukan ini.',
        style: AppTypography.bodySmall,
      ),
    ];
  }
}

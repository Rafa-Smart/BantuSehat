import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import 'admin_panel_widgets.dart';

/// Tab "Moderasi Laporan": laporan postingan dan komentar, dengan aksi sembunyikan atau abaikan.
class AdminReportsTab extends StatelessWidget {
  final List<AdminReportEntity> postReports;
  final List<AdminCommentReportEntity> commentReports;
  final void Function(String id, {required bool hide}) onPostReview;
  final void Function(String id, {required bool hide}) onCommentReview;

  const AdminReportsTab({
    super.key,
    required this.postReports,
    required this.commentReports,
    required this.onPostReview,
    required this.onCommentReview,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        AdminSectionTitle('Laporan Postingan (${postReports.length})'),
        const SizedBox(height: 8),
        if (postReports.isEmpty)
          const AdminEmptyCard('Tidak ada laporan postingan.')
        else
          for (final report in postReports)
            AdminItemCard(
              child: _ReportBody(
                reason: report.reason,
                preview: report.postCaption,
                onHide: () => onPostReview(report.id, hide: true),
                onIgnore: () => onPostReview(report.id, hide: false),
              ),
            ),
        const SizedBox(height: 14),
        AdminSectionTitle('Laporan Komentar (${commentReports.length})'),
        const SizedBox(height: 8),
        if (commentReports.isEmpty)
          const AdminEmptyCard('Tidak ada laporan komentar.')
        else
          for (final report in commentReports)
            AdminItemCard(
              child: _ReportBody(
                reason: report.reason,
                preview: report.commentBody,
                onHide: () => onCommentReview(report.id, hide: true),
                onIgnore: () => onCommentReview(report.id, hide: false),
              ),
            ),
      ],
    );
  }
}

class _ReportBody extends StatelessWidget {
  final String reason;
  final String? preview;
  final VoidCallback onHide;
  final VoidCallback onIgnore;

  const _ReportBody({
    required this.reason,
    required this.preview,
    required this.onHide,
    required this.onIgnore,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Alasan: $reason', style: AppTypography.titleMedium),
        if (preview != null) Text(preview!, style: AppTypography.bodySmall),
        const SizedBox(height: 8),
        Row(
          children: [
            FilledButton(onPressed: onHide, child: const Text('Sembunyikan')),
            const SizedBox(width: 8),
            OutlinedButton(onPressed: onIgnore, child: const Text('Abaikan')),
          ],
        ),
      ],
    );
  }
}

import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import '../../screens/member_profile_screen.dart';
import '../../screens/post_detail_screen.dart';
import '../../state/healty_app_state.dart';
import 'admin_panel_widgets.dart';

/// Tab "Moderasi Laporan": laporan postingan dan komentar, dengan aksi sembunyikan atau abaikan.
class AdminReportsTab extends StatelessWidget {
  final HealtyAppState appState;
  final List<AdminReportEntity> postReports;
  final List<AdminCommentReportEntity> commentReports;
  final void Function(String id, {required bool hide}) onPostReview;
  final void Function(String id, {required bool hide}) onCommentReview;

  const AdminReportsTab({
    super.key,
    required this.appState,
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
                details: _PostReportDetails(appState: appState, report: report),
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
  final Widget? details;

  const _ReportBody({
    required this.reason,
    required this.preview,
    required this.onHide,
    required this.onIgnore,
    this.details,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('Alasan: $reason', style: AppTypography.titleMedium),
        ?details,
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

/// Penulis, pelapor, dan tautan ke profil serta postingan yang dilaporkan.
class _PostReportDetails extends StatelessWidget {
  final HealtyAppState appState;
  final AdminReportEntity report;

  const _PostReportDetails({required this.appState, required this.report});

  void _openProfile(BuildContext context, String id) =>
      Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => MemberProfileScreen(appState: appState, memberId: id),
        ),
      );

  void _openPost(BuildContext context) => Navigator.of(context).push(
    MaterialPageRoute<void>(
      builder: (_) =>
          PostDetailScreen(appState: appState, postId: report.postId),
    ),
  );

  Widget _person(
    BuildContext context,
    String role,
    String? id,
    String? name,
    String? username, {
    String? note,
  }) {
    if (id == null) return const SizedBox.shrink();
    final label =
        '${name ?? 'Akun tidak ditemukan'}${username == null ? '' : ' (@$username)'}';
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: Row(
        children: [
          Expanded(
            child: Text(
              '$role: $label${note == null ? '' : ' · $note'}',
              style: AppTypography.bodySmall,
            ),
          ),
          TextButton(
            onPressed: () => _openProfile(context, id),
            child: const Text('Lihat profil'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        _person(
          context,
          'Penulis',
          report.authorId,
          report.authorName,
          report.authorUsername,
          note: report.postAnonymous ? 'Anonim di publik' : null,
        ),
        _person(
          context,
          'Pelapor',
          report.reporterId,
          report.reporterName,
          report.reporterUsername,
        ),
        TextButton(
          onPressed: () => _openPost(context),
          child: const Text('Lihat postingan'),
        ),
      ],
    );
  }
}

import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/community_entities.dart';
import 'admin_panel_widgets.dart';

/// Tab "Verifikasi Dokter": filter Menunggu/Ditolak dan aksi setujui, tolak, atau lihat bukti.
class AdminApplicationsTab extends StatelessWidget {
  final List<AdminApplicationEntity> shown;
  final int pendingCount;
  final int rejectedCount;
  final String filter;
  final ValueChanged<String> onFilter;
  final ValueChanged<String> onViewProof;
  final void Function(String userId, {required bool approve}) onReview;

  const AdminApplicationsTab({
    super.key,
    required this.shown,
    required this.pendingCount,
    required this.rejectedCount,
    required this.filter,
    required this.onFilter,
    required this.onViewProof,
    required this.onReview,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Wrap(
          spacing: 8,
          children: [
            ChoiceChip(
              label: Text('Menunggu ($pendingCount)'),
              selected: filter == 'pending',
              onSelected: (_) => onFilter('pending'),
            ),
            ChoiceChip(
              label: Text('Ditolak ($rejectedCount)'),
              selected: filter == 'rejected',
              onSelected: (_) => onFilter('rejected'),
            ),
          ],
        ),
        const SizedBox(height: 10),
        if (shown.isEmpty)
          const AdminEmptyCard('Tidak ada pengajuan pada kategori ini.')
        else
          for (final app in shown)
            AdminItemCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    app.member.displayName,
                    style: AppTypography.titleMedium,
                  ),
                  Text(
                    '${app.member.specialty ?? '-'} · STR/SIP: ${app.licenseReference}',
                    style: AppTypography.bodySmall,
                  ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    children: [
                      if (app.hasProof)
                        OutlinedButton(
                          onPressed: () => onViewProof(app.member.userId),
                          child: const Text('Lihat Bukti'),
                        ),
                      FilledButton(
                        onPressed: () =>
                            onReview(app.member.userId, approve: true),
                        child: const Text('Setujui'),
                      ),
                      OutlinedButton(
                        onPressed: () =>
                            onReview(app.member.userId, approve: false),
                        child: const Text('Tolak'),
                      ),
                    ],
                  ),
                ],
              ),
            ),
      ],
    );
  }
}

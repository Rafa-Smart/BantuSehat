import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';
import '../../../domain/entities/community_entities.dart';
import 'admin_panel_widgets.dart';

/// Tab "Kapasitas & Log Audit": kuota video Daily.co dan riwayat aksi admin.
class AdminCapacityTab extends StatelessWidget {
  final AdminUsageEntity? usage;
  final List<AdminAuditLogEntity> auditLogs;

  const AdminCapacityTab({
    super.key,
    required this.usage,
    required this.auditLogs,
  });

  @override
  Widget build(BuildContext context) {
    final usage = this.usage;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (usage != null)
          FrostedGlassCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('KUOTA VIDEO DAILY.CO', style: AppTypography.eyebrow),
                const SizedBox(height: 6),
                Text('Bulan: ${usage.month}', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Sesi terpesan: ${usage.reservedSessions} / ${usage.bookingLimit}',
                  style: AppTypography.bodyMedium,
                ),
                Text(
                  'Sisa kuota sesi: ${usage.remainingBookingSlots}',
                  style: AppTypography.bodyMedium,
                ),
                Text(
                  'Estimasi menit peserta: ${usage.estimatedParticipantMinutes} menit',
                  style: AppTypography.bodySmall,
                ),
              ],
            ),
          ),
        const SizedBox(height: 10),
        if (auditLogs.isEmpty)
          const AdminEmptyCard('Belum ada catatan audit.')
        else
          for (final log in auditLogs)
            AdminItemCard(
              bottomSpacing: 8,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${log.action} · ${log.actorName}',
                    style: AppTypography.titleMedium,
                  ),
                  if (log.detail.isNotEmpty)
                    Text(log.detail, style: AppTypography.bodySmall),
                  Text(
                    formatRelativeTimeId(log.createdAt),
                    style: AppTypography.caption,
                  ),
                ],
              ),
            ),
      ],
    );
  }
}

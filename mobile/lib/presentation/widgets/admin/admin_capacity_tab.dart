import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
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
        if (usage != null) _UsageCard(usage: usage),
        const SizedBox(height: 10),
        const AdminSectionTitle('Log audit'),
        const SizedBox(height: 8),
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
                    formatDateTimeId(log.createdAt),
                    style: AppTypography.caption,
                  ),
                ],
              ),
            ),
      ],
    );
  }
}

class _UsageCard extends StatelessWidget {
  const _UsageCard({required this.usage});

  final AdminUsageEntity usage;

  @override
  Widget build(BuildContext context) {
    final limit = usage.bookingLimit;
    final ratio = limit <= 0
        ? 0.0
        : (usage.reservedSessions / limit).clamp(0.0, 1.0);
    final nearFull = ratio >= 0.9;
    return SizedBox(
      width: double.infinity,
      child: FrostedGlassCard(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('Kuota video Daily.co', style: AppTypography.titleMedium),
            Text('Bulan ${usage.month}', style: AppTypography.caption),
            const SizedBox(height: 12),
            ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: LinearProgressIndicator(
                value: ratio,
                minHeight: 10,
                backgroundColor: AppColors.sky100,
                color: nearFull ? AppColors.triageRed : AppColors.sky600,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              '${usage.reservedSessions} dari $limit sesi terpesan',
              style: AppTypography.bodyMedium.copyWith(
                fontWeight: FontWeight.w700,
              ),
            ),
            Text(
              'Sisa ${usage.remainingBookingSlots} sesi · estimasi ${usage.estimatedParticipantMinutes} menit peserta',
              style: AppTypography.caption,
            ),
          ],
        ),
      ),
    );
  }
}

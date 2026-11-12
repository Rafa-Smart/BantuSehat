import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/reminder_entity.dart';
import '../screens/reminder_screen.dart';
import '../state/healty_app_state.dart';

class ReminderCardWidget extends StatelessWidget {
  final HealtyAppState appState;

  const ReminderCardWidget({super.key, required this.appState});

  void _openReminderScreen(BuildContext context) {
    Navigator.of(context).push(
      MaterialPageRoute(
        builder: (_) => ReminderScreen(appState: appState),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final activeReminders = appState.activeReminders;
    final hasActive = activeReminders.isNotEmpty;
    final first = hasActive ? activeReminders.first : null;

    return FrostedGlassCard(
      fillColor: const Color(0xEAF6FBFB),
      onTap: () => _openReminderScreen(context),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 38,
                height: 38,
                decoration: BoxDecoration(
                  color: AppColors.sky200,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.alarm_on_rounded,
                  color: AppColors.navy800,
                  size: 22,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Jadwal Perawatan & Obat',
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy800,
                      ),
                    ),
                    Text(
                      'Android Exact Alarm • Offline-First',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                decoration: BoxDecoration(
                  color: hasActive
                      ? AppColors.sky500.withValues(alpha: 0.15)
                      : Colors.black.withValues(alpha: 0.05),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: Text(
                  hasActive ? '${activeReminders.length} Aktif' : '0 Jadwal',
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w700,
                    color: hasActive ? AppColors.navy800 : AppColors.textMuted,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (hasActive && first != null) ...[
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.8),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.sky200),
              ),
              child: Row(
                children: [
                  Icon(
                    first.type == ReminderType.medication
                        ? Icons.medication_liquid_outlined
                        : Icons.healing_outlined,
                    color: AppColors.navy700,
                    size: 20,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          first.title,
                          style: AppTypography.bodyMedium.copyWith(
                            fontWeight: FontWeight.w600,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                        Text(
                          'Pukul: ${first.scheduledTimes.join(", ")}'
                          '${first.dosageInstructions != null ? " • ${first.dosageInstructions}" : ""}',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMuted,
                          ),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ] else ...[
            Text(
              'Belum ada alarm pengingat aktif. Pasang otomatis setelah konsultasi Chat Triase atau WoundScan.',
              style: AppTypography.bodySmall.copyWith(
                color: AppColors.textBody,
              ),
            ),
          ],
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Text(
                  'Kelola jadwal & riwayat kepatuhan',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.navy700,
                    fontWeight: FontWeight.w600,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
              const SizedBox(width: 8),
              const Icon(
                Icons.arrow_forward_rounded,
                size: 16,
                color: AppColors.navy700,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

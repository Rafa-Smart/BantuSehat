import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/adherence_analytics_entity.dart';
import 'adherence_style.dart';

/// Ringkasan utama: persentase kepatuhan, predikat, bilah kemajuan, dan runtun hari.
class AdherenceScoreHero extends StatelessWidget {
  const AdherenceScoreHero({super.key, required this.analytics});

  final AdherenceAnalyticsEntity analytics;

  @override
  Widget build(BuildContext context) {
    final style = AdherenceStyle.of(context);
    final color = style.gradeColor(analytics.grade);
    final noData = analytics.grade == AdherenceGrade.noData;
    final rate = analytics.adherenceRate.clamp(0.0, 100.0);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: style.highContrast ? Colors.white : color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(
          color: style.highContrast ? color : color.withValues(alpha: 0.25),
          width: style.borderWidth,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Expanded(
                child: noData
                    ? Text(
                        'Belum ada data',
                        style: AppTypography.titleLarge.copyWith(
                          fontWeight: FontWeight.w800,
                          color: color,
                        ),
                      )
                    : Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${rate.toStringAsFixed(0)}%',
                            style: AppTypography.headlineMedium.copyWith(
                              fontWeight: FontWeight.w800,
                              color: color,
                              fontSize: 38,
                              height: 1,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            analytics.gradeLabel,
                            style: AppTypography.bodySmall.copyWith(
                              fontWeight: FontWeight.w700,
                              color: color,
                            ),
                          ),
                        ],
                      ),
              ),
              if (analytics.streakDays > 0) ...[
                const SizedBox(width: 12),
                _StreakBadge(days: analytics.streakDays, style: style),
              ],
            ],
          ),
          if (!noData) ...[
            const SizedBox(height: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: rate / 100,
                minHeight: 10,
                color: color,
                backgroundColor: Colors.white,
              ),
            ),
          ],
          const SizedBox(height: 10),
          Text(
            'Dihitung dari jadwal yang sudah jatuh tempo dan status yang Anda catat sendiri.',
            style: AppTypography.caption.copyWith(
              color: style.muted,
              height: 1.4,
            ),
          ),
        ],
      ),
    );
  }
}

class _StreakBadge extends StatelessWidget {
  const _StreakBadge({required this.days, required this.style});

  final int days;
  final AdherenceStyle style;

  @override
  Widget build(BuildContext context) {
    final color = style.highContrast
        ? AppColors.textMain
        : const Color(0xFFC2410C);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        color: style.highContrast ? Colors.white : const Color(0xFFFFF7ED),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: style.highContrast ? color : const Color(0xFFFDBA74),
          width: style.borderWidth,
        ),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(Icons.local_fire_department_rounded, size: 20, color: color),
          Text(
            '$days hari',
            style: AppTypography.caption.copyWith(
              fontWeight: FontWeight.w800,
              color: color,
            ),
          ),
          Text(
            'beruntun',
            style: AppTypography.caption.copyWith(fontSize: 11, color: color),
          ),
        ],
      ),
    );
  }
}

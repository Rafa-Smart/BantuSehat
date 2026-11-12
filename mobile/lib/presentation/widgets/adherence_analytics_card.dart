import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/adherence_analytics_entity.dart';

class AdherenceAnalyticsCard extends StatelessWidget {
  final AdherenceAnalyticsEntity analytics;
  final int selectedDaysRange;
  final ValueChanged<int> onDaysRangeChanged;

  const AdherenceAnalyticsCard({
    super.key,
    required this.analytics,
    required this.selectedDaysRange,
    required this.onDaysRangeChanged,
  });

  @override
  Widget build(BuildContext context) {
    final gradeColor = _getGradeColor(analytics.grade);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.sky200),
        boxShadow: const [
          BoxShadow(
            color: Color(0x0C155365),
            blurRadius: 20,
            offset: Offset(0, 6),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Statistik Kepatuhan',
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Kepatuhan minum obat & rawat luka',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
              Container(
                decoration: BoxDecoration(
                  color: AppColors.canvasBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                padding: const EdgeInsets.all(2),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    _RangeToggleButton(
                      label: '7 Hari',
                      isSelected: selectedDaysRange == 7,
                      onTap: () => onDaysRangeChanged(7),
                    ),
                    _RangeToggleButton(
                      label: '30 Hari',
                      isSelected: selectedDaysRange == 30,
                      onTap: () => onDaysRangeChanged(30),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                decoration: BoxDecoration(
                  color: gradeColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: gradeColor.withValues(alpha: 0.25)),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      '${analytics.adherenceRate.toStringAsFixed(0)}%',
                      style: AppTypography.headlineMedium.copyWith(
                        fontWeight: FontWeight.w800,
                        color: gradeColor,
                        fontSize: 22,
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      analytics.gradeLabel,
                      style: AppTypography.caption.copyWith(
                        fontWeight: FontWeight.w700,
                        color: gradeColor,
                      ),
                    ),
                  ],
                ),
              ),
              if (analytics.streakDays > 0)
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                  decoration: BoxDecoration(
                    color: const Color(0xFFFFF7ED),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: const Color(0xFFFDBA74)),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      const Text('🔥 ', style: TextStyle(fontSize: 14)),
                      Text(
                        '${analytics.streakDays} Hari Beruntun',
                        style: AppTypography.caption.copyWith(
                          fontWeight: FontWeight.w700,
                          color: const Color(0xFFC2410C),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 20),
          Text(
            'Tren Harian:',
            style: AppTypography.caption.copyWith(
              fontWeight: FontWeight.w600,
              color: AppColors.textBody,
            ),
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 100,
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: analytics.dailyPoints.map((point) {
                return Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 3),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.end,
                      children: [
                        if (point.totalTaken > 0)
                          Text(
                            '${point.totalTaken}',
                            style: AppTypography.caption.copyWith(
                              fontSize: 10,
                              fontWeight: FontWeight.w700,
                              color: AppColors.navy800,
                            ),
                          ),
                        const SizedBox(height: 4),
                        Container(
                          height: (point.rate * 54).clamp(6.0, 54.0),
                          width: double.infinity,
                          decoration: BoxDecoration(
                            color: point.totalScheduled == 0
                                ? AppColors.sky200.withValues(alpha: 0.5)
                                : point.rate >= 0.8
                                    ? const Color(0xFF10B981)
                                    : point.rate >= 0.4
                                        ? const Color(0xFFF59E0B)
                                        : const Color(0xFFEF4444),
                            borderRadius: BorderRadius.circular(6),
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          point.dayLabel,
                          style: AppTypography.caption.copyWith(
                            fontSize: 10,
                            color: AppColors.textMuted,
                            fontWeight: FontWeight.w600,
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              }).toList(),
            ),
          ),
          const Divider(height: 24),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceAround,
            children: [
              _StatItem(
                label: 'Total Terjadwal',
                value: '${analytics.totalScheduled}',
                icon: Icons.calendar_today_rounded,
                iconColor: AppColors.navy800,
              ),
              _StatItem(
                label: 'Diminum/Rawat',
                value: '${analytics.totalTaken}',
                icon: Icons.check_circle_rounded,
                iconColor: const Color(0xFF10B981),
              ),
              _StatItem(
                label: 'Dilewati',
                value: '${analytics.totalSkipped}',
                icon: Icons.cancel_rounded,
                iconColor: const Color(0xFFEF4444),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Color _getGradeColor(AdherenceGrade grade) {
    switch (grade) {
      case AdherenceGrade.excellent:
        return const Color(0xFF0D9488); // Teal
      case AdherenceGrade.good:
        return const Color(0xFF2563EB); // Blue
      case AdherenceGrade.needsAttention:
        return const Color(0xFFE11D48); // Rose
      case AdherenceGrade.noData:
        return AppColors.textMuted;
    }
  }
}

class _RangeToggleButton extends StatelessWidget {
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _RangeToggleButton({
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
        decoration: BoxDecoration(
          color: isSelected ? Colors.white : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
          boxShadow: isSelected
              ? const [
                  BoxShadow(
                    color: Color(0x10000000),
                    blurRadius: 6,
                    offset: Offset(0, 2),
                  ),
                ]
              : null,
        ),
        child: Text(
          label,
          style: AppTypography.caption.copyWith(
            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            color: isSelected ? AppColors.navy800 : AppColors.textMuted,
          ),
        ),
      ),
    );
  }
}

class _StatItem extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;
  final Color iconColor;

  const _StatItem({
    required this.label,
    required this.value,
    required this.icon,
    required this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 14, color: iconColor),
            const SizedBox(width: 4),
            Text(
              value,
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.w800,
                color: AppColors.navy800,
              ),
            ),
          ],
        ),
        const SizedBox(height: 2),
        Text(
          label,
          style: AppTypography.caption.copyWith(
            fontSize: 10,
            color: AppColors.textMuted,
          ),
        ),
      ],
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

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
    final highContrast = MediaQuery.highContrastOf(context);
    final gradeColor = highContrast
        ? AppColors.textMain
        : _getGradeColor(analytics.grade);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: highContrast ? AppColors.textMain : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
        boxShadow: highContrast
            ? const []
            : const [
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
          LayoutBuilder(
            builder: (context, constraints) {
              final compact =
                  constraints.maxWidth < 380 ||
                  MediaQuery.textScalerOf(context).scale(14) > 15;
              final title = Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Semantics(
                    header: true,
                    child: Text(
                      'Statistik Kepatuhan',
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.w700,
                        color: AppColors.navy800,
                      ),
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'Kepatuhan minum obat & rawat luka',
                    style: AppTypography.caption.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
              );
              final rangeSelector = Container(
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.canvasBg,
                  borderRadius: BorderRadius.circular(12),
                  border: highContrast
                      ? Border.all(color: AppColors.textMain, width: 1.5)
                      : null,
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
              );

              if (compact) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    title,
                    const SizedBox(height: 12),
                    Align(
                      alignment: Alignment.centerRight,
                      child: rangeSelector,
                    ),
                  ],
                );
              }

              return Row(
                children: [
                  Expanded(child: title),
                  const SizedBox(width: 12),
                  rangeSelector,
                ],
              );
            },
          ),
          const SizedBox(height: 18),
          Wrap(
            spacing: 12,
            runSpacing: 12,
            crossAxisAlignment: WrapCrossAlignment.center,
            children: [
              Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 8,
                ),
                decoration: BoxDecoration(
                  color: highContrast
                      ? Colors.white
                      : gradeColor.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(
                    color: highContrast
                        ? gradeColor
                        : gradeColor.withValues(alpha: 0.25),
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (analytics.grade == AdherenceGrade.noData)
                      Text(
                        'Belum ada data',
                        style: AppTypography.titleMedium.copyWith(
                          fontWeight: FontWeight.w700,
                          color: gradeColor,
                        ),
                      )
                    else ...[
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
                  ],
                ),
              ),
              if (analytics.streakDays > 0)
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 12,
                    vertical: 8,
                  ),
                  decoration: BoxDecoration(
                    color: highContrast
                        ? Colors.white
                        : const Color(0xFFFFF7ED),
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(
                      color: highContrast
                          ? AppColors.textMain
                          : const Color(0xFFFDBA74),
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        Icons.local_fire_department_rounded,
                        size: 17,
                        color: highContrast
                            ? AppColors.textMain
                            : const Color(0xFFC2410C),
                      ),
                      const SizedBox(width: 5),
                      Text(
                        '${analytics.streakDays} hari beruntun',
                        style: AppTypography.caption.copyWith(
                          fontWeight: FontWeight.w700,
                          color: highContrast
                              ? AppColors.textMain
                              : const Color(0xFFC2410C),
                        ),
                      ),
                    ],
                  ),
                ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Persentase dihitung dari jadwal yang sudah jatuh tempo dan status yang Anda catat sendiri.',
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
              height: 1.4,
            ),
          ),
          const SizedBox(height: 20),
          Semantics(
            header: true,
            child: Text(
              'Tren harian',
              style: AppTypography.caption.copyWith(
                fontWeight: FontWeight.w600,
                color: AppColors.textBody,
              ),
            ),
          ),
          const SizedBox(height: 10),
          if (analytics.grade == AdherenceGrade.noData)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 18),
              decoration: BoxDecoration(
                color: highContrast ? Colors.white : AppColors.canvasBg,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              child: Column(
                children: [
                  Icon(
                    Icons.calendar_today_outlined,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                    size: 22,
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Belum ada jadwal dalam $selectedDaysRange hari terakhir.',
                    textAlign: TextAlign.center,
                    style: AppTypography.bodySmall.copyWith(
                      color: highContrast
                          ? AppColors.textMain
                          : AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            )
          else
            LayoutBuilder(
              builder: (context, constraints) {
                final textScale =
                    (MediaQuery.textScalerOf(context).scale(12) / 12)
                        .clamp(1.0, 3.0)
                        .toDouble();
                final basePointWidth = selectedDaysRange == 30 ? 48.0 : 40.0;
                final pointWidth = basePointWidth * textScale;
                final chartHeight = 100.0 + (textScale - 1) * 36;
                final contentWidth = (analytics.dailyPoints.length * pointWidth)
                    .clamp(constraints.maxWidth, double.infinity)
                    .toDouble();
                final canScroll = contentWidth > constraints.maxWidth;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (canScroll) ...[
                      Text(
                        'Geser grafik untuk melihat semua hari',
                        style: AppTypography.caption.copyWith(
                          color: highContrast
                              ? AppColors.textMain
                              : AppColors.textMuted,
                        ),
                      ),
                      const SizedBox(height: 6),
                    ],
                    SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: SizedBox(
                        width: contentWidth,
                        height: chartHeight,
                        child: Row(
                          crossAxisAlignment: CrossAxisAlignment.end,
                          children: analytics.dailyPoints.map((point) {
                            final scheduled = point.totalScheduled;
                            final ratePercent = (point.rate * 100).round();
                            final accessibleDate = MaterialLocalizations.of(
                              context,
                            ).formatFullDate(point.date);
                            final accessibilityLabel = scheduled == 0
                                ? '$accessibleDate: tidak ada jadwal yang jatuh tempo'
                                : '$accessibleDate: ${point.totalTaken} dari $scheduled jadwal dilakukan, $ratePercent persen';
                            return Expanded(
                              child: Semantics(
                                container: true,
                                label: accessibilityLabel,
                                child: ExcludeSemantics(
                                  child: Padding(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 3,
                                    ),
                                    child: Column(
                                      mainAxisAlignment: MainAxisAlignment.end,
                                      children: [
                                        Text(
                                          scheduled == 0
                                              ? '—'
                                              : '$ratePercent%',
                                          style: AppTypography.caption.copyWith(
                                            fontSize: 12,
                                            fontWeight: FontWeight.w700,
                                            color: scheduled == 0
                                                ? highContrast
                                                      ? AppColors.textMain
                                                      : AppColors.textMuted
                                                : AppColors.navy800,
                                          ),
                                        ),
                                        const SizedBox(height: 4),
                                        Container(
                                          height: (point.rate * 54)
                                              .clamp(6.0, 54.0)
                                              .toDouble(),
                                          width: double.infinity,
                                          decoration: BoxDecoration(
                                            color: scheduled == 0
                                                ? AppColors.textMuted
                                                : point.rate >= 0.8
                                                ? AppColors.triageGreen
                                                : point.rate >= 0.4
                                                ? AppColors.triageYellow
                                                : AppColors.triageRed,
                                            borderRadius: BorderRadius.circular(
                                              6,
                                            ),
                                          ),
                                        ),
                                        const SizedBox(height: 6),
                                        Text(
                                          selectedDaysRange == 30
                                              ? '${point.date.day}/${point.date.month}'
                                              : point.dayLabel,
                                          style: AppTypography.caption.copyWith(
                                            fontSize: 12,
                                            color: highContrast
                                                ? AppColors.textMain
                                                : AppColors.textMuted,
                                            fontWeight: FontWeight.w600,
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                            );
                          }).toList(),
                        ),
                      ),
                    ),
                  ],
                );
              },
            ),
          if (analytics.grade != AdherenceGrade.noData) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 12,
              runSpacing: 8,
              children: const [
                _ChartLegendItem(color: AppColors.triageGreen, label: '≥80%'),
                _ChartLegendItem(
                  color: AppColors.triageYellow,
                  label: '40–79%',
                ),
                _ChartLegendItem(color: AppColors.triageRed, label: '<40%'),
                _ChartLegendItem(
                  color: AppColors.textMuted,
                  label: 'Tanpa jadwal',
                ),
              ],
            ),
          ],
          const Divider(height: 24),
          Wrap(
            alignment: WrapAlignment.center,
            spacing: 20,
            runSpacing: 12,
            children: [
              _StatItem(
                label: 'Terjadwal',
                value: '${analytics.totalScheduled}',
                icon: Icons.calendar_today_rounded,
                iconColor: AppColors.navy800,
                highContrast: highContrast,
              ),
              _StatItem(
                label: 'Dilakukan',
                value: '${analytics.totalTaken}',
                icon: Icons.check_circle_rounded,
                iconColor: AppColors.triageGreen,
                highContrast: highContrast,
              ),
              _StatItem(
                label: 'Dilewati',
                value: '${analytics.totalSkipped}',
                icon: Icons.cancel_rounded,
                iconColor: AppColors.triageRed,
                highContrast: highContrast,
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
        return AppColors.triageGreen;
      case AdherenceGrade.good:
        return AppColors.navy800;
      case AdherenceGrade.needsAttention:
        return AppColors.triageRed;
      case AdherenceGrade.noData:
        return AppColors.textMuted;
    }
  }
}

class _ChartLegendItem extends StatelessWidget {
  final Color color;
  final String label;

  const _ChartLegendItem({required this.color, required this.label});

  @override
  Widget build(BuildContext context) => Semantics(
    label: label,
    child: ExcludeSemantics(
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 9,
            height: 9,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 5),
          Text(
            label,
            style: AppTypography.caption.copyWith(
              color: MediaQuery.highContrastOf(context)
                  ? AppColors.textMain
                  : AppColors.textMuted,
              fontSize: 12,
            ),
          ),
        ],
      ),
    ),
  );
}

class _RangeToggleButton extends StatefulWidget {
  final String label;
  final bool isSelected;
  final VoidCallback onTap;

  const _RangeToggleButton({
    required this.label,
    required this.isSelected,
    required this.onTap,
  });

  @override
  State<_RangeToggleButton> createState() => _RangeToggleButtonState();
}

class _RangeToggleButtonState extends State<_RangeToggleButton> {
  bool _hasFocus = false;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final isSelected = widget.isSelected;
    final label = widget.label;
    void activate() {
      if (isSelected) return;
      HapticFeedback.selectionClick();
      widget.onTap();
    }

    return Semantics(
      button: true,
      selected: isSelected,
      label: label,
      onTap: activate,
      child: ExcludeSemantics(
        child: ConstrainedBox(
          constraints: const BoxConstraints(minHeight: 48, minWidth: 64),
          child: AnimatedContainer(
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 180),
            decoration: BoxDecoration(
              color: isSelected
                  ? highContrast
                        ? AppColors.navy800
                        : Colors.white
                  : Colors.transparent,
              borderRadius: BorderRadius.circular(10),
              border: highContrast && isSelected
                  ? Border.all(color: Colors.white, width: _hasFocus ? 2 : 1.5)
                  : _hasFocus
                  ? Border.all(
                      color: isSelected ? Colors.white : AppColors.navy800,
                      width: 1.5,
                    )
                  : null,
              boxShadow: isSelected && !highContrast
                  ? const [
                      BoxShadow(
                        color: Color(0x10000000),
                        blurRadius: 6,
                        offset: Offset(0, 2),
                      ),
                    ]
                  : null,
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(10),
              child: InkWell(
                onTap: activate,
                onFocusChange: (focused) {
                  if (_hasFocus != focused) {
                    setState(() => _hasFocus = focused);
                  }
                },
                borderRadius: BorderRadius.circular(10),
                child: Padding(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 10,
                  ),
                  child: Center(
                    child: Text(
                      label,
                      style: AppTypography.caption.copyWith(
                        fontWeight: isSelected
                            ? FontWeight.w700
                            : FontWeight.w500,
                        color: isSelected
                            ? highContrast
                                  ? Colors.white
                                  : AppColors.navy800
                            : highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                      ),
                    ),
                  ),
                ),
              ),
            ),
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
  final bool highContrast;

  const _StatItem({
    required this.label,
    required this.value,
    required this.icon,
    required this.iconColor,
    required this.highContrast,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      constraints: const BoxConstraints(minWidth: 96),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : iconColor.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(16),
        border: highContrast
            ? Border.all(color: AppColors.textMain, width: 1.5)
            : null,
      ),
      child: Column(
        children: [
          Icon(
            icon,
            size: 18,
            color: highContrast ? AppColors.textMain : iconColor,
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w800,
              color: AppColors.navy800,
            ),
          ),
          Text(
            label,
            textAlign: TextAlign.center,
            style: AppTypography.caption.copyWith(
              fontSize: 12,
              color: highContrast ? AppColors.textMain : AppColors.textMuted,
            ),
          ),
        ],
      ),
    );
  }
}

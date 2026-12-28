import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/adherence_analytics_entity.dart';
import 'adherence_style.dart';

/// Grafik batang tren harian beserta legenda warna. Untuk 30 hari, grafik dapat digeser.
class AdherenceTrendChart extends StatelessWidget {
  const AdherenceTrendChart({
    super.key,
    required this.analytics,
    required this.days,
  });

  final AdherenceAnalyticsEntity analytics;
  final int days;

  @override
  Widget build(BuildContext context) {
    final style = AdherenceStyle.of(context);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Semantics(
          header: true,
          child: Text(
            'Tren harian',
            style: AppTypography.titleMedium.copyWith(
              fontWeight: FontWeight.w700,
              color: AppColors.navy800,
            ),
          ),
        ),
        const SizedBox(height: 10),
        if (analytics.grade == AdherenceGrade.noData)
          _EmptyTrend(days: days, style: style)
        else ...[
          _Bars(analytics: analytics, days: days, style: style),
          const SizedBox(height: 12),
          const Wrap(
            spacing: 14,
            runSpacing: 8,
            children: [
              _LegendItem(color: AppColors.triageGreen, label: '≥80%'),
              _LegendItem(color: AppColors.triageYellow, label: '40–79%'),
              _LegendItem(color: AppColors.triageRed, label: '<40%'),
              _LegendItem(color: AppColors.textMuted, label: 'Tanpa jadwal'),
            ],
          ),
        ],
      ],
    );
  }
}

class _EmptyTrend extends StatelessWidget {
  const _EmptyTrend({required this.days, required this.style});

  final int days;
  final AdherenceStyle style;

  @override
  Widget build(BuildContext context) => Container(
    width: double.infinity,
    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 20),
    decoration: style.panelDecoration(),
    child: Column(
      children: [
        Icon(Icons.bar_chart_rounded, color: style.muted, size: 26),
        const SizedBox(height: 8),
        Text(
          'Belum ada jadwal dalam $days hari terakhir.',
          textAlign: TextAlign.center,
          style: AppTypography.bodySmall.copyWith(color: style.muted),
        ),
      ],
    ),
  );
}

class _Bars extends StatelessWidget {
  const _Bars({
    required this.analytics,
    required this.days,
    required this.style,
  });

  final AdherenceAnalyticsEntity analytics;
  final int days;
  final AdherenceStyle style;

  static const double _maxBar = 54;

  @override
  Widget build(BuildContext context) => LayoutBuilder(
    builder: (context, constraints) {
      final textScale = (MediaQuery.textScalerOf(context).scale(12) / 12)
          .clamp(1.0, 3.0)
          .toDouble();
      final pointWidth = (days == 30 ? 48.0 : 40.0) * textScale;
      final chartHeight = 100.0 + (textScale - 1) * 36;
      final innerWidth = constraints.maxWidth - 20;
      final contentWidth = (analytics.dailyPoints.length * pointWidth)
          .clamp(innerWidth, double.infinity)
          .toDouble();
      final canScroll = contentWidth > innerWidth;
      return Container(
        padding: const EdgeInsets.fromLTRB(10, 14, 10, 12),
        decoration: style.panelDecoration(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (canScroll) ...[
              Text(
                'Geser grafik untuk melihat semua hari',
                style: AppTypography.caption.copyWith(color: style.muted),
              ),
              const SizedBox(height: 8),
            ],
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: SizedBox(
                width: contentWidth,
                height: chartHeight,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    for (final point in analytics.dailyPoints)
                      Expanded(
                        child: _Bar(point: point, days: days, style: style),
                      ),
                  ],
                ),
              ),
            ),
          ],
        ),
      );
    },
  );
}

class _Bar extends StatelessWidget {
  const _Bar({required this.point, required this.days, required this.style});

  final DailyAdherencePoint point;
  final int days;
  final AdherenceStyle style;

  Color get _color {
    if (point.totalScheduled == 0) return AppColors.textMuted;
    if (point.rate >= 0.8) return AppColors.triageGreen;
    if (point.rate >= 0.4) return AppColors.triageYellow;
    return AppColors.triageRed;
  }

  @override
  Widget build(BuildContext context) {
    final scheduled = point.totalScheduled;
    final percent = (point.rate * 100).round();
    final date = MaterialLocalizations.of(context).formatFullDate(point.date);
    final label = scheduled == 0
        ? '$date: tidak ada jadwal yang jatuh tempo'
        : '$date: ${point.totalTaken} dari $scheduled jadwal dilakukan, $percent persen';
    return Semantics(
      container: true,
      label: label,
      child: ExcludeSemantics(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 3),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              _FitText(
                scheduled == 0 ? '—' : '$percent%',
                color: scheduled == 0 ? style.muted : AppColors.navy800,
                weight: FontWeight.w700,
              ),
              const SizedBox(height: 4),
              Container(
                height: (point.rate * _Bars._maxBar).clamp(6.0, _Bars._maxBar),
                width: double.infinity,
                decoration: BoxDecoration(
                  color: _color,
                  borderRadius: BorderRadius.circular(6),
                ),
              ),
              const SizedBox(height: 6),
              _FitText(
                days == 30
                    ? '${point.date.day}/${point.date.month}'
                    : point.dayLabel,
                color: style.muted,
                weight: FontWeight.w600,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LegendItem extends StatelessWidget {
  const _LegendItem({required this.color, required this.label});

  final Color color;
  final String label;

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
              color: AdherenceStyle.of(context).muted,
              fontSize: 12,
            ),
          ),
        ],
      ),
    ),
  );
}

/// Teks satu baris yang mengecil bila kolom grafik sempit, agar tidak membungkus.
class _FitText extends StatelessWidget {
  const _FitText(this.text, {required this.color, required this.weight});

  final String text;
  final Color color;
  final FontWeight weight;

  @override
  Widget build(BuildContext context) => FittedBox(
    fit: BoxFit.scaleDown,
    child: Text(
      text,
      maxLines: 1,
      style: AppTypography.caption.copyWith(
        fontSize: 12,
        fontWeight: weight,
        color: color,
      ),
    ),
  );
}

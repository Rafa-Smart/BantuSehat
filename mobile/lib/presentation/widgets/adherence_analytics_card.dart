import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../domain/entities/adherence_analytics_entity.dart';
import 'adherence/adherence_range_selector.dart';
import 'adherence/adherence_score_hero.dart';
import 'adherence/adherence_stat_tiles.dart';
import 'adherence/adherence_style.dart';
import 'adherence/adherence_trend_chart.dart';

/// Kartu statistik kepatuhan: judul, rentang, skor utama, tiga angka ringkas, lalu tren harian.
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
    final style = AdherenceStyle.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(
          color: style.border,
          width: style.highContrast ? 1.5 : 1,
        ),
        boxShadow: style.highContrast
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
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Semantics(
            header: true,
            child: Text(
              'Statistik Kepatuhan',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.w800,
                color: AppColors.navy800,
              ),
            ),
          ),
          const SizedBox(height: 2),
          Text(
            'Kepatuhan minum obat & rawat luka',
            style: AppTypography.caption.copyWith(color: style.muted),
          ),
          const SizedBox(height: 14),
          AdherenceRangeSelector(
            selectedDays: selectedDaysRange,
            onChanged: onDaysRangeChanged,
          ),
          const SizedBox(height: 14),
          AdherenceScoreHero(analytics: analytics),
          const SizedBox(height: 12),
          AdherenceStatTiles(analytics: analytics),
          const SizedBox(height: 20),
          AdherenceTrendChart(analytics: analytics, days: selectedDaysRange),
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/adherence_analytics_entity.dart';
import 'adherence_style.dart';

/// Tiga angka ringkas (terjadwal, dilakukan, dilewati) dengan lebar sama.
class AdherenceStatTiles extends StatelessWidget {
  const AdherenceStatTiles({super.key, required this.analytics});

  final AdherenceAnalyticsEntity analytics;

  @override
  Widget build(BuildContext context) {
    final style = AdherenceStyle.of(context);
    final tiles = [
      _Tile(
        label: 'Terjadwal',
        value: analytics.totalScheduled,
        icon: Icons.event_note_rounded,
        color: AppColors.navy800,
        style: style,
      ),
      _Tile(
        label: 'Dilakukan',
        value: analytics.totalTaken,
        icon: Icons.check_circle_rounded,
        color: AppColors.triageGreen,
        style: style,
      ),
      _Tile(
        label: 'Dilewati',
        value: analytics.totalSkipped,
        icon: Icons.cancel_rounded,
        color: AppColors.triageRed,
        style: style,
      ),
    ];
    return IntrinsicHeight(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          for (var i = 0; i < tiles.length; i++) ...[
            if (i > 0) const SizedBox(width: 10),
            Expanded(child: tiles[i]),
          ],
        ],
      ),
    );
  }
}

class _Tile extends StatelessWidget {
  const _Tile({
    required this.label,
    required this.value,
    required this.icon,
    required this.color,
    required this.style,
  });

  final String label;
  final int value;
  final IconData icon;
  final Color color;
  final AdherenceStyle style;

  @override
  Widget build(BuildContext context) => Semantics(
    container: true,
    label: '$label: $value',
    child: ExcludeSemantics(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 14),
        decoration: BoxDecoration(
          color: style.highContrast
              ? Colors.white
              : color.withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(16),
          border: style.highContrast
              ? Border.all(color: AppColors.textMain, width: 1.5)
              : null,
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              icon,
              size: 22,
              color: style.highContrast ? AppColors.textMain : color,
            ),
            const SizedBox(height: 6),
            Text(
              '$value',
              style: AppTypography.titleLarge.copyWith(
                fontWeight: FontWeight.w800,
                color: AppColors.navy800,
              ),
            ),
            const SizedBox(height: 2),
            Text(
              label,
              textAlign: TextAlign.center,
              style: AppTypography.caption.copyWith(color: style.muted),
            ),
          ],
        ),
      ),
    ),
  );
}

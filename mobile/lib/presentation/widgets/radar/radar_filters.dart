import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Pemilih radius pencarian: deretan segmen sama lebar dalam satu bingkai.
class RadarRadiusSelector extends StatelessWidget {
  const RadarRadiusSelector({
    super.key,
    required this.options,
    required this.selected,
    required this.enabled,
    required this.onSelected,
  });

  final List<double> options;
  final double selected;
  final bool enabled;
  final ValueChanged<double> onSelected;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Row(
      crossAxisAlignment: CrossAxisAlignment.center,
      children: [
        Icon(
          Icons.radar_rounded,
          size: 20,
          color: highContrast ? AppColors.textMain : AppColors.sky600,
        ),
        const SizedBox(width: 8),
        Text(
          'Radius',
          style: AppTypography.bodySmall.copyWith(
            fontWeight: FontWeight.w800,
            color: AppColors.textMain,
          ),
        ),
        const SizedBox(width: 10),
        Expanded(
          child: Opacity(
            opacity: enabled ? 1 : 0.55,
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: AppColors.surfacePure,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                ),
              ),
              child: Padding(
                padding: const EdgeInsets.all(3),
                child: Row(
                  children: [
                    for (final km in options)
                      Expanded(
                        child: _Segment(
                          label: km.toStringAsFixed(0),
                          selected: km == selected,
                          onTap: enabled && km != selected
                              ? () {
                                  HapticFeedback.selectionClick();
                                  onSelected(km);
                                }
                              : null,
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ),
        ),
        const SizedBox(width: 6),
        Text('km', style: AppTypography.caption),
      ],
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: '$label kilometer',
    child: ExcludeSemantics(
      child: Material(
        color: selected ? AppColors.navy800 : Colors.transparent,
        borderRadius: BorderRadius.circular(11),
        child: InkWell(
          borderRadius: BorderRadius.circular(11),
          onTap: onTap,
          child: SizedBox(
            height: 38,
            child: Center(
              child: Text(
                label,
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  color: selected ? Colors.white : AppColors.textMuted,
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

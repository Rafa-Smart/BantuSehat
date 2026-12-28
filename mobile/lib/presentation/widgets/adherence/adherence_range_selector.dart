import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import 'adherence_style.dart';

/// Pilihan rentang 7 / 30 hari: dua segmen sama lebar memenuhi kartu.
class AdherenceRangeSelector extends StatelessWidget {
  const AdherenceRangeSelector({
    super.key,
    required this.selectedDays,
    required this.onChanged,
  });

  final int selectedDays;
  final ValueChanged<int> onChanged;

  @override
  Widget build(BuildContext context) {
    final style = AdherenceStyle.of(context);
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: style.panelDecoration(radius: 14),
      child: Row(
        children: [
          for (final days in const [7, 30]) ...[
            if (days != 7) const SizedBox(width: 4),
            Expanded(
              child: _Segment(
                label: '$days Hari',
                selected: selectedDays == days,
                highContrast: style.highContrast,
                onTap: () => onChanged(days),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _Segment extends StatelessWidget {
  const _Segment({
    required this.label,
    required this.selected,
    required this.highContrast,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final bool highContrast;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    void activate() {
      if (selected) return;
      HapticFeedback.selectionClick();
      onTap();
    }

    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      onTap: activate,
      child: ExcludeSemantics(
        child: AnimatedContainer(
          duration: reduceMotion
              ? Duration.zero
              : const Duration(milliseconds: 180),
          constraints: const BoxConstraints(minHeight: 44),
          decoration: BoxDecoration(
            color: selected ? AppColors.navy800 : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          child: InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: activate,
            child: Center(
              child: Text(
                label,
                style: AppTypography.bodySmall.copyWith(
                  fontWeight: selected ? FontWeight.w700 : FontWeight.w600,
                  color: selected
                      ? Colors.white
                      : highContrast
                      ? AppColors.textMain
                      : AppColors.textMuted,
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';

/// Keeps complete labels available when the viewport or text size changes.
class GlassSegmentedControl extends StatelessWidget {
  final List<({String label, IconData icon})> items;
  final int selectedIndex;
  final ValueChanged<int> onChanged;

  const GlassSegmentedControl({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.onChanged,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final stacked =
            constraints.maxWidth / items.length <
            MediaQuery.textScalerOf(context).scale(100);
        final buttons = List.generate(items.length, (index) {
          final selected = index == selectedIndex;
          final item = items[index];
          return Semantics(
            selected: selected,
            button: true,
            label: item.label,
            child: ExcludeSemantics(
              child: TextButton.icon(
                key: ValueKey('segment-$index'),
                onPressed: () {
                  HapticFeedback.selectionClick();
                  onChanged(index);
                },
                style: TextButton.styleFrom(
                  minimumSize: const Size(0, 48),
                  padding: const EdgeInsets.symmetric(
                    horizontal: 10,
                    vertical: 12,
                  ),
                  backgroundColor: selected
                      ? AppColors.navy800
                      : Colors.transparent,
                  foregroundColor: selected ? Colors.white : AppColors.textBody,
                  textStyle: Theme.of(context).textTheme.bodySmall
                      ?.copyWith(fontWeight: FontWeight.w600),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(14),
                  ),
                ),
                icon: Icon(item.icon, size: 19),
                label: Text(item.label, textAlign: TextAlign.center),
              ),
            ),
          );
        });
        return Container(
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: Colors.white.withValues(alpha: 0.8),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(color: AppColors.sky200),
          ),
          child: stacked
              ? Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: buttons,
                )
              : Row(
                  children: buttons
                      .map((button) => Expanded(child: button))
                      .toList(),
                ),
        );
      },
    );
  }
}

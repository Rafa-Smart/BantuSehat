import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';

/// Keeps complete labels available when the viewport or text size changes.
class GlassSegmentedControl extends StatelessWidget {
  final List<({String label, IconData icon})> items;
  final int selectedIndex;
  final ValueChanged<int> onChanged;
  final bool enabled;

  const GlassSegmentedControl({
    super.key,
    required this.items,
    required this.selectedIndex,
    required this.onChanged,
    this.enabled = true,
  });

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return LayoutBuilder(
      builder: (context, constraints) {
        final stacked =
            constraints.maxWidth / items.length <
            MediaQuery.textScalerOf(context).scale(100);
        final verticalIconLayout = items.length >= 3 && !stacked;
        final buttons = List.generate(items.length, (index) {
          final selected = index == selectedIndex;
          final item = items[index];
          void activate() {
            if (!enabled) return;
            HapticFeedback.selectionClick();
            onChanged(index);
          }

          return Semantics(
            selected: selected,
            button: true,
            enabled: enabled,
            label: item.label,
            onTap: enabled ? activate : null,
            child: ExcludeSemantics(
              child: TextButton(
                key: ValueKey('segment-$index'),
                onPressed: enabled ? activate : null,
                style:
                    TextButton.styleFrom(
                      animationDuration: MediaQuery.disableAnimationsOf(context)
                          ? Duration.zero
                          : const Duration(milliseconds: 180),
                      minimumSize: const Size(0, 48),
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 12,
                      ),
                      backgroundColor: selected
                          ? enabled
                                ? AppColors.navy800
                                : AppColors.textMuted
                          : Colors.transparent,
                      foregroundColor: selected
                          ? Colors.white
                          : enabled
                          ? AppColors.textBody
                          : AppColors.textMuted,
                      textStyle: Theme.of(context).textTheme.bodySmall
                          ?.copyWith(fontWeight: FontWeight.w600),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                      ),
                    ).copyWith(
                      overlayColor: WidgetStateProperty.resolveWith((states) {
                        if (states.contains(WidgetState.focused)) {
                          return selected
                              ? Colors.white.withValues(
                                  alpha: highContrast ? 0.22 : 0.16,
                                )
                              : AppColors.sky200.withValues(
                                  alpha: highContrast ? 1 : 0.72,
                                );
                        }
                        if (states.contains(WidgetState.pressed)) {
                          return selected
                              ? Colors.white.withValues(alpha: 0.12)
                              : AppColors.navy800.withValues(alpha: 0.1);
                        }
                        if (states.contains(WidgetState.hovered)) {
                          return selected
                              ? Colors.white.withValues(
                                  alpha: highContrast ? 0.14 : 0.08,
                                )
                              : AppColors.navy800.withValues(
                                  alpha: highContrast ? 0.12 : 0.06,
                                );
                        }
                        return null;
                      }),
                      shape: WidgetStateProperty.resolveWith((states) {
                        final focused =
                            enabled && states.contains(WidgetState.focused);
                        final focusColor = selected
                            ? Colors.white
                            : AppColors.navy800;
                        return RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                          side: focused
                              ? BorderSide(
                                  color: focusColor,
                                  width: highContrast ? 2 : 1.5,
                                )
                              : BorderSide.none,
                        );
                      }),
                    ),
                child: verticalIconLayout
                    ? Column(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(item.icon, size: 19),
                          const SizedBox(height: 4),
                          Text(item.label, textAlign: TextAlign.center),
                        ],
                      )
                    : Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(item.icon, size: 19),
                          const SizedBox(width: 8),
                          Flexible(
                            child: Text(
                              item.label,
                              textAlign: TextAlign.center,
                            ),
                          ),
                        ],
                      ),
              ),
            ),
          );
        });
        return Container(
          padding: const EdgeInsets.all(5),
          decoration: BoxDecoration(
            color: highContrast
                ? Colors.white
                : Colors.white.withValues(alpha: 0.8),
            borderRadius: BorderRadius.circular(20),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
              width: highContrast ? 1.5 : 1,
            ),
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

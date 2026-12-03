import 'dart:ui';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';
import '../theme/app_typography.dart';

class NavDockItem {
  final IconData icon;
  final String label;
  const NavDockItem(this.icon, this.label);
}

class FloatingNavDock extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onIndexChanged;
  final List<NavDockItem>? items;
  const FloatingNavDock({
    super.key,
    required this.currentIndex,
    required this.onIndexChanged,
    this.items,
  });

  static const List<NavDockItem> defaultPatientItems = [
    NavDockItem(Icons.grid_view_outlined, 'Beranda'),
    NavDockItem(Icons.chat_bubble_outline_rounded, 'Chat'),
    NavDockItem(Icons.camera_alt_outlined, 'Pindai'),
    NavDockItem(Icons.location_on_outlined, 'Radar'),
    NavDockItem(Icons.description_outlined, 'Catatan'),
  ];

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final resolvedItems = items ?? defaultPatientItems;
    return Semantics(
      container: true,
      explicitChildNodes: true,
      label: 'Navigasi utama',
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(12, 8, 12, 12),
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(24),
              boxShadow: highContrast
                  ? null
                  : const [
                      BoxShadow(
                        color: Color(0x1F0B3A4F),
                        blurRadius: 30,
                        offset: Offset(0, 10),
                      ),
                    ],
            ),
            child: ClipRRect(
              borderRadius: BorderRadius.circular(24),
              child: Builder(
                builder: (context) {
                  final dockMaterial = Material(
                    color: highContrast
                        ? Colors.white
                        : Colors.white.withValues(alpha: 0.94),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(24),
                      side: BorderSide(
                        color: highContrast ? AppColors.textMain : Colors.white,
                        width: highContrast ? 1.5 : 1,
                      ),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(6),
                      child: LayoutBuilder(
                        builder: (context, constraints) {
                          final textScale =
                              MediaQuery.textScalerOf(context).scale(14) / 14;
                          final useTwoRows =
                              textScale >= 1.2 || constraints.maxWidth < 300;
                          if (!useTwoRows) {
                            return Row(
                              children: List.generate(
                                resolvedItems.length,
                                (index) => Expanded(
                                  child: _buildDestination(
                                    context,
                                    index: index,
                                    item: resolvedItems[index],
                                    selected: index == currentIndex,
                                  ),
                                ),
                              ),
                            );
                          }

                          final itemWidth = (constraints.maxWidth - 12) / 3;
                          return Wrap(
                            alignment: WrapAlignment.center,
                            spacing: 6,
                            runSpacing: 6,
                            children: List.generate(
                              resolvedItems.length,
                              (index) => SizedBox(
                                width: itemWidth,
                                child: _buildDestination(
                                  context,
                                  index: index,
                                  item: resolvedItems[index],
                                  selected: index == currentIndex,
                                ),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                  );
                  if (highContrast) return dockMaterial;
                  return BackdropFilter(
                    filter: ImageFilter.blur(sigmaX: 16, sigmaY: 16),
                    child: dockMaterial,
                  );
                },
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildDestination(
    BuildContext context, {
    required int index,
    required NavDockItem item,
    required bool selected,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    void selectTab() {
      HapticFeedback.selectionClick();
      onIndexChanged(index);
    }

    return Semantics(
      selected: selected,
      button: true,
      label: item.label,
      hint: selected ? 'Tab aktif' : 'Buka tab ${item.label}',
      onTap: selectTab,
      child: Tooltip(
        message: item.label,
        child: ExcludeSemantics(
          child: AnimatedContainer(
            duration: MediaQuery.disableAnimationsOf(context)
                ? Duration.zero
                : const Duration(milliseconds: 360),
            curve: Curves.easeOutCubic,
            decoration: BoxDecoration(
              color: selected
                  ? AppColors.sky100.withValues(alpha: 0.94)
                  : Colors.transparent,
              borderRadius: BorderRadius.circular(18),
              boxShadow: selected && !highContrast
                  ? const [
                      BoxShadow(
                        color: Color(0x14377E99),
                        blurRadius: 12,
                        offset: Offset(0, 4),
                      ),
                    ]
                  : null,
            ),
            child: Material(
              color: Colors.transparent,
              borderRadius: BorderRadius.circular(18),
              child: InkWell(
                key: ValueKey('nav-$index'),
                borderRadius: BorderRadius.circular(18),
                overlayColor: WidgetStateProperty.resolveWith((states) {
                  if (states.contains(WidgetState.focused)) {
                    return selected
                        ? Colors.white.withValues(alpha: 0.32)
                        : AppColors.sky200;
                  }
                  return null;
                }),
                onTap: selectTab,
                child: ConstrainedBox(
                  constraints: const BoxConstraints(minHeight: 52),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 2),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        AnimatedScale(
                          scale: selected ? 1.08 : 1,
                          duration: MediaQuery.disableAnimationsOf(context)
                              ? Duration.zero
                              : const Duration(milliseconds: 360),
                          curve: Curves.easeOutCubic,
                          child: Icon(
                            item.icon,
                            size: 21,
                            color: selected
                                ? AppColors.navy800
                                : highContrast
                                ? AppColors.textMain
                                : AppColors.textMuted,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          item.label,
                          textAlign: TextAlign.center,
                          style: AppTypography.caption.copyWith(
                            fontSize: 10,
                            fontWeight: selected
                                ? FontWeight.w700
                                : FontWeight.w500,
                            color: selected
                                ? AppColors.navy800
                                : highContrast
                                ? AppColors.textMain
                                : AppColors.textBody,
                          ),
                        ),
                      ],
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

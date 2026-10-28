import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_colors.dart';
import '../theme/app_decorations.dart';

class FloatingNavDock extends StatelessWidget {
  final int currentIndex;
  final ValueChanged<int> onIndexChanged;

  const FloatingNavDock({
    super.key,
    required this.currentIndex,
    required this.onIndexChanged,
  });

  @override
  Widget build(BuildContext context) {
    final navItems = [
      _NavItem(icon: Icons.grid_view_rounded, label: 'Beranda'),
      _NavItem(icon: Icons.chat_bubble_outline_rounded, label: 'Konsultasi'),
      _NavItem(icon: Icons.document_scanner_rounded, label: 'Scan Hub', isScanner: true),
      _NavItem(icon: Icons.location_on_outlined, label: 'Radar'),
      _NavItem(icon: Icons.description_outlined, label: 'RME'),
    ];

    return SafeArea(
      child: Container(
        margin: const EdgeInsets.fromLTRB(18.0, 0, 18.0, 12.0),
        child: ClipRRect(
          borderRadius: BorderRadius.circular(999.0),
          child: BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 24.0, sigmaY: 24.0),
            child: Container(
              decoration: AppDecorations.floatingDock,
              padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 8.0),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: List.generate(navItems.length, (idx) {
                  final item = navItems[idx];
                  final isSelected = currentIndex == idx;

                  if (item.isScanner) {
                    return GestureDetector(
                      onTap: () {
                        HapticFeedback.mediumImpact();
                        onIndexChanged(idx);
                      },
                      child: Container(
                        width: 44,
                        height: 44,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: AppColors.navy800,
                          boxShadow: [
                            BoxShadow(
                              color: AppColors.navy800.withOpacity(0.30),
                              blurRadius: 12.0,
                              offset: const Offset(0, 4),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.camera_alt_rounded,
                          color: Colors.white,
                          size: 21,
                        ),
                      ),
                    );
                  }

                  return GestureDetector(
                    onTap: () {
                      HapticFeedback.lightImpact();
                      onIndexChanged(idx);
                    },
                    behavior: HitTestBehavior.opaque,
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      curve: Curves.easeOutCubic,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 14.0,
                        vertical: 8.0,
                      ),
                      decoration: BoxDecoration(
                        color: isSelected
                            ? AppColors.sky300.withOpacity(0.40)
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(999.0),
                      ),
                      child: Icon(
                        item.icon,
                        size: 22,
                        color: isSelected ? AppColors.navy800 : AppColors.textMuted,
                      ),
                    ),
                  );
                }),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _NavItem {
  final IconData icon;
  final String label;
  final bool isScanner;

  _NavItem({
    required this.icon,
    required this.label,
    this.isScanner = false,
  });
}

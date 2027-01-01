import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Satu tab pil: label dan (opsional) angka kecil di sampingnya.
class AdminPillTab {
  const AdminPillTab(this.label, {this.count});

  final String label;
  final int? count;
}

/// Tab pil yang bisa digeser mendatar; dipakai untuk tab utama dan filter panel admin.
class AdminPillTabs extends StatelessWidget {
  const AdminPillTabs({
    super.key,
    required this.tabs,
    required this.selected,
    required this.onSelect,
    this.compact = false,
  });

  final List<AdminPillTab> tabs;
  final int selected;
  final ValueChanged<int> onSelect;

  /// Versi lebih kecil untuk filter di dalam tab.
  final bool compact;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: compact ? 36 : 44,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        itemCount: tabs.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (_, i) => _Pill(
          tab: tabs[i],
          selected: i == selected,
          compact: compact,
          onTap: () => onSelect(i),
        ),
      ),
    );
  }
}

class _Pill extends StatelessWidget {
  const _Pill({
    required this.tab,
    required this.selected,
    required this.compact,
    required this.onTap,
  });

  final AdminPillTab tab;
  final bool selected;
  final bool compact;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fg = selected ? Colors.white : AppColors.navy800;
    final count = tab.count;
    return Semantics(
      button: true,
      selected: selected,
      label: count == null ? tab.label : '${tab.label}, $count',
      child: Material(
        color: selected ? AppColors.navy800 : Colors.white,
        shape: StadiumBorder(
          side: BorderSide(
            color: selected ? AppColors.navy800 : AppColors.sky200,
          ),
        ),
        child: InkWell(
          customBorder: const StadiumBorder(),
          onTap: onTap,
          child: Padding(
            padding: EdgeInsets.symmetric(horizontal: compact ? 12 : 16),
            child: Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  tab.label,
                  style: AppTypography.bodySmall.copyWith(
                    color: fg,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                if (count != null && count > 0) ...[
                  const SizedBox(width: 8),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 7,
                      vertical: 1,
                    ),
                    decoration: BoxDecoration(
                      color: selected ? Colors.white24 : AppColors.sky100,
                      borderRadius: BorderRadius.circular(99),
                    ),
                    child: Text(
                      '$count',
                      style: AppTypography.caption.copyWith(
                        color: fg,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

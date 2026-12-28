import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';

/// Satu tab pada [ScrollTabs]: label, ikon opsional, dan jumlah opsional.
class ScrollTab {
  const ScrollTab(this.label, {this.icon, this.count});

  final String label;
  final IconData? icon;
  final int? count;
}

/// Deretan tab yang bisa digeser kiri-kanan. Tab terpilih berwarna navy dan
/// otomatis digulirkan ke area terlihat.
class ScrollTabs extends StatefulWidget {
  const ScrollTabs({
    super.key,
    required this.tabs,
    required this.selected,
    required this.onSelected,
    this.padding = EdgeInsets.zero,
  });

  final List<ScrollTab> tabs;
  final int selected;
  final ValueChanged<int> onSelected;
  final EdgeInsetsGeometry padding;

  @override
  State<ScrollTabs> createState() => _ScrollTabsState();
}

class _ScrollTabsState extends State<ScrollTabs> {
  final Map<int, GlobalKey> _keys = {};

  GlobalKey _keyFor(int index) => _keys.putIfAbsent(index, GlobalKey.new);

  @override
  void didUpdateWidget(covariant ScrollTabs oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selected != widget.selected) _reveal();
  }

  void _reveal() => WidgetsBinding.instance.addPostFrameCallback((_) {
    final context = _keys[widget.selected]?.currentContext;
    if (context == null || !context.mounted) return;
    Scrollable.ensureVisible(
      context,
      alignment: 0.5,
      duration: MediaQuery.disableAnimationsOf(context)
          ? Duration.zero
          : const Duration(milliseconds: 220),
      curve: Curves.easeOutCubic,
    );
  });

  @override
  Widget build(BuildContext context) => SizedBox(
    height: 46,
    child: SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: widget.padding,
      physics: const BouncingScrollPhysics(),
      child: Row(
        children: [
          for (var index = 0; index < widget.tabs.length; index++) ...[
            if (index > 0) const SizedBox(width: 8),
            _TabChip(
              key: _keyFor(index),
              tab: widget.tabs[index],
              selected: index == widget.selected,
              onTap: () {
                if (index == widget.selected) return;
                HapticFeedback.selectionClick();
                widget.onSelected(index);
              },
            ),
          ],
        ],
      ),
    ),
  );
}

class _TabChip extends StatelessWidget {
  const _TabChip({
    super.key,
    required this.tab,
    required this.selected,
    required this.onTap,
  });

  final ScrollTab tab;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final foreground = selected
        ? Colors.white
        : highContrast
        ? AppColors.textMain
        : AppColors.navy800;
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(14),
      side: BorderSide(
        color: selected
            ? AppColors.navy800
            : highContrast
            ? AppColors.textMain
            : AppColors.sky200,
        width: highContrast ? 1.5 : 1,
      ),
    );
    return Semantics(
      button: true,
      selected: selected,
      label: tab.count == null ? tab.label : '${tab.label}, ${tab.count}',
      child: ExcludeSemantics(
        child: Material(
          color: selected ? AppColors.navy800 : AppColors.surfacePure,
          shape: shape,
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 14),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  if (tab.icon != null) ...[
                    Icon(tab.icon, size: 18, color: foreground),
                    const SizedBox(width: 7),
                  ],
                  Text(
                    tab.label,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      color: foreground,
                    ),
                  ),
                  if (tab.count != null) ...[
                    const SizedBox(width: 8),
                    DecoratedBox(
                      decoration: BoxDecoration(
                        color: selected
                            ? Colors.white.withValues(alpha: 0.2)
                            : AppColors.sky100,
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Padding(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 7,
                          vertical: 2,
                        ),
                        child: Text(
                          '${tab.count}',
                          style: TextStyle(
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                            color: foreground,
                          ),
                        ),
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

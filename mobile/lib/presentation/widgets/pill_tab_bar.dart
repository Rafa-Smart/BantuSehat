import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Satu pilihan pada [PillTabBar].
class PillTab<T> {
  const PillTab({required this.value, required this.label});

  final T value;
  final String label;
}

/// Bilah tab berbentuk pil yang bisa digeser ke samping.
///
/// Dipakai di Deteksi Dini agar pilihan tes tetap satu baris, besar, dan
/// mudah disentuh; pilihan aktif otomatis digulir ke tengah layar.
class PillTabBar<T> extends StatefulWidget {
  const PillTabBar({
    super.key,
    required this.tabs,
    required this.selected,
    required this.onSelected,
  });

  final List<PillTab<T>> tabs;
  final T selected;
  final ValueChanged<T> onSelected;

  @override
  State<PillTabBar<T>> createState() => _PillTabBarState<T>();
}

class _PillTabBarState<T> extends State<PillTabBar<T>> {
  final Map<T, GlobalKey> _keys = {};

  GlobalKey _keyFor(T value) => _keys.putIfAbsent(value, GlobalKey.new);

  @override
  void didUpdateWidget(PillTabBar<T> oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selected == widget.selected) return;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final tabContext = _keyFor(widget.selected).currentContext;
      if (tabContext == null) return;
      Scrollable.ensureVisible(
        tabContext,
        alignment: 0.5,
        duration: const Duration(milliseconds: 220),
        curve: Curves.easeOut,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      padding: const EdgeInsets.symmetric(horizontal: 2, vertical: 2),
      child: Row(
        children: [
          for (final tab in widget.tabs)
            Padding(
              key: _keyFor(tab.value),
              padding: const EdgeInsets.only(right: 8),
              child: _PillTabButton(
                label: tab.label,
                selected: tab.value == widget.selected,
                onTap: () => widget.onSelected(tab.value),
              ),
            ),
        ],
      ),
    );
  }
}

class _PillTabButton extends StatelessWidget {
  const _PillTabButton({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      button: true,
      selected: selected,
      label: label,
      child: ExcludeSemantics(
        child: Material(
          color: selected ? AppColors.navy800 : AppColors.sky100,
          shape: StadiumBorder(
            side: BorderSide(
              color: selected ? AppColors.navy800 : AppColors.sky200,
            ),
          ),
          child: InkWell(
            customBorder: const StadiumBorder(),
            onTap: onTap,
            child: ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 48),
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 18),
                child: Center(
                  widthFactor: 1,
                  child: Text(
                    label,
                    style: TextStyle(
                      fontSize: 15,
                      fontWeight: FontWeight.w700,
                      color: selected ? Colors.white : AppColors.navy800,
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

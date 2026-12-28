import 'package:flutter/material.dart';

import '../../theme/app_colors.dart';
import '../../theme/app_typography.dart';
import '../nav_dock_item.dart';
import 'dock_style.dart';
import 'glass_surface.dart';

/// Lapisan menu aksi di atas dock: latar redup, lalu daftar pill kaca yang
/// muncul bertahap dari yang paling dekat dock.
///
/// [animation] bernilai 0 saat tertutup dan 1 saat terbuka. Karena semua
/// animasi diturunkan dari satu controller, membalik controller otomatis
/// menutup menu dengan urutan yang sama.
class DockActionMenu extends StatelessWidget {
  const DockActionMenu({
    super.key,
    required this.animation,
    required this.anchor,
    required this.items,
    required this.onSelected,
    required this.onDismiss,
  });

  final Animation<double> animation;
  final LayerLink anchor;
  final List<NavDockItem> items;
  final ValueChanged<int> onSelected;
  final VoidCallback onDismiss;

  /// Jeda masuk per baris. Baris paling bawah (paling dekat dock) muncul pertama.
  static const double _stagger = 0.1;
  static const double _rowSpan = 0.6;

  @override
  Widget build(BuildContext context) => Stack(
    children: [
      Positioned.fill(
        child: FadeTransition(
          opacity: animation,
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: onDismiss,
            child: const ColoredBox(color: DockStyle.scrim),
          ),
        ),
      ),
      CompositedTransformFollower(
        link: anchor,
        showWhenUnlinked: false,
        targetAnchor: Alignment.topRight,
        followerAnchor: Alignment.bottomRight,
        offset: const Offset(0, -DockStyle.menuGap),
        // Menu panjang (8 pilihan) tetap muat di layar pendek: dapat digulir.
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(context).height * 0.74,
          ),
          child: SingleChildScrollView(
            reverse: true,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                for (var index = 0; index < items.length; index++) ...[
                  if (index > 0) const SizedBox(height: DockStyle.menuSpacing),
                  _StaggeredRow(
                    animation: animation,
                    rank: items.length - 1 - index,
                    child: DockActionRow(
                      key: ValueKey('nav-more-$index'),
                      item: items[index],
                      onTap: () => onSelected(index),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    ],
  );
}

/// Membuat satu baris muncul dengan jeda: naik sedikit, membesar, dan memudar.
class _StaggeredRow extends StatelessWidget {
  const _StaggeredRow({
    required this.animation,
    required this.rank,
    required this.child,
  });

  final Animation<double> animation;
  final int rank;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    final start = (rank * DockActionMenu._stagger).clamp(
      0.0,
      1.0 - DockActionMenu._rowSpan,
    );
    final curved = CurvedAnimation(
      parent: animation,
      curve: Interval(
        start,
        start + DockActionMenu._rowSpan,
        curve: Curves.easeOutCubic,
      ),
      reverseCurve: Interval(
        start,
        start + DockActionMenu._rowSpan,
        curve: Curves.easeInCubic,
      ),
    );
    return AnimatedBuilder(
      animation: curved,
      child: child,
      builder: (context, child) {
        final t = curved.value;
        return Opacity(
          opacity: t.clamp(0.0, 1.0),
          child: Transform.translate(
            offset: Offset(0, (1 - t) * 22),
            child: Transform.scale(
              scale: 0.9 + 0.1 * t,
              alignment: Alignment.centerRight,
              child: child,
            ),
          ),
        );
      },
    );
  }
}

/// Satu pilihan di menu: ikon berwarna di kiri, label di kanan, dalam pill kaca.
class DockActionRow extends StatelessWidget {
  const DockActionRow({super.key, required this.item, required this.onTap});

  final NavDockItem item;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final accent = item.accent ?? AppColors.sky500;
    final radius = BorderRadius.circular(DockStyle.menuItemHeight / 2);
    return Semantics(
      button: true,
      label: item.label,
      child: ExcludeSemantics(
        child: Material(
          color: Colors.transparent,
          borderRadius: radius,
          child: InkWell(
            borderRadius: radius,
            onTap: onTap,
            child: GlassSurface(
              borderRadius: radius,
              height: DockStyle.menuItemHeight,
              // Batasi lebar agar label panjang di layar kecil tidak melampaui layar.
              constraintsWidth: MediaQuery.sizeOf(context).width * 0.7,
              padding: const EdgeInsets.only(left: 6, right: 20),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: accent,
                      shape: BoxShape.circle,
                    ),
                    child: Icon(item.icon, color: Colors.white, size: 22),
                  ),
                  const SizedBox(width: 14),
                  Flexible(
                    child: Text(
                      item.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.bodyMedium.copyWith(
                        color: Colors.white,
                        fontWeight: FontWeight.w600,
                        fontSize: 15,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

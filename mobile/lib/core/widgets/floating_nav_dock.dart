import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'dock/dock_action_menu.dart';
import 'dock/dock_style.dart';
import 'dock/glass_surface.dart';
import 'nav_dock_item.dart';

export 'nav_dock_item.dart';

/// Dock navigasi kaca gelap: pill berisi ikon tujuan, dan tombol bulat di kanan
/// yang membuka menu aksi bila [moreItems] diisi.
class FloatingNavDock extends StatefulWidget {
  final int currentIndex;
  final ValueChanged<int> onIndexChanged;
  final List<NavDockItem>? items;
  final List<NavDockItem> moreItems;
  final ValueChanged<int>? onMoreSelected;

  const FloatingNavDock({
    super.key,
    required this.currentIndex,
    required this.onIndexChanged,
    this.items,
    this.moreItems = const [],
    this.onMoreSelected,
  });

  /// Empat tujuan utama pasien. Menu aksi di kanan berisi pilihan lainnya.
  static const List<NavDockItem> defaultPatientItems = [
    NavDockItem(Icons.home_rounded, 'Beranda'),
    NavDockItem(Icons.chat_bubble_outline_rounded, 'Chat AI'),
    NavDockItem(Icons.groups_outlined, 'Komunitas'),
    NavDockItem(Icons.description_outlined, 'Catatan'),
  ];

  @override
  State<FloatingNavDock> createState() => _FloatingNavDockState();
}

class _FloatingNavDockState extends State<FloatingNavDock>
    with SingleTickerProviderStateMixin {
  late final AnimationController _menu = AnimationController(
    vsync: this,
    duration: DockStyle.openDuration,
    reverseDuration: DockStyle.closeDuration,
  );
  final OverlayPortalController _portal = OverlayPortalController();
  final LayerLink _anchor = LayerLink();

  bool get _hasMenu =>
      widget.moreItems.isNotEmpty && widget.onMoreSelected != null;

  @override
  void initState() {
    super.initState();
    // Setelah menutup sepenuhnya, lepaskan lapisan overlay agar tidak memakan
    // layout. Status "dismissed" juga tercapai bila pembukaan dibatalkan.
    _menu.addStatusListener((status) {
      if (status == AnimationStatus.dismissed) _portal.hide();
    });
  }

  @override
  void dispose() {
    _menu.dispose();
    super.dispose();
  }

  bool get _isOpen =>
      _menu.status == AnimationStatus.forward ||
      _menu.status == AnimationStatus.completed;

  void _toggleMenu() {
    HapticFeedback.selectionClick();
    if (_isOpen) {
      _closeMenu();
    } else {
      _openMenu();
    }
  }

  void _openMenu() {
    if (!_portal.isShowing) _portal.show();
    _menu.forward();
  }

  void _closeMenu() => _menu.reverse();

  void _selectMenuItem(int index) {
    HapticFeedback.selectionClick();
    _closeMenu();
    widget.onMoreSelected?.call(index);
  }

  @override
  Widget build(BuildContext context) {
    final items = widget.items ?? FloatingNavDock.defaultPatientItems;
    return SafeArea(
      top: false,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
        child: Row(
          children: [
            Expanded(
              child: _NavPill(
                items: items,
                currentIndex: widget.currentIndex,
                onSelected: (index) {
                  HapticFeedback.selectionClick();
                  widget.onIndexChanged(index);
                },
              ),
            ),
            if (_hasMenu) ...[const SizedBox(width: 12), _menuButton()],
          ],
        ),
      ),
    );
  }

  Widget _menuButton() => OverlayPortal(
    controller: _portal,
    overlayChildBuilder: (context) => DockActionMenu(
      animation: _menu,
      anchor: _anchor,
      items: widget.moreItems,
      onSelected: _selectMenuItem,
      onDismiss: _closeMenu,
    ),
    child: CompositedTransformTarget(
      link: _anchor,
      child: _ActionButton(turns: _menu, onPressed: _toggleMenu),
    ),
  );
}

/// Pill navigasi berisi ikon. Item aktif ditandai lingkaran biru yang bergeser halus.
class _NavPill extends StatelessWidget {
  const _NavPill({
    required this.items,
    required this.currentIndex,
    required this.onSelected,
  });

  final List<NavDockItem> items;
  final int currentIndex;
  final ValueChanged<int> onSelected;

  @override
  Widget build(BuildContext context) {
    final radius = BorderRadius.circular(DockStyle.pillHeight / 2);
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    return GlassSurface(
      borderRadius: radius,
      height: DockStyle.pillHeight,
      padding: const EdgeInsets.symmetric(horizontal: 8),
      child: LayoutBuilder(
        builder: (context, constraints) {
          final cell = constraints.maxWidth / items.length;
          final selected = currentIndex >= 0 && currentIndex < items.length;
          return Stack(
            children: [
              if (selected)
                AnimatedPositioned(
                  duration: reduceMotion
                      ? Duration.zero
                      : DockStyle.selectionDuration,
                  curve: Curves.easeOutCubic,
                  left: cell * currentIndex + (cell - DockStyle.itemSize) / 2,
                  top: (DockStyle.pillHeight - DockStyle.itemSize) / 2,
                  width: DockStyle.itemSize,
                  height: DockStyle.itemSize,
                  child: const DecoratedBox(
                    decoration: BoxDecoration(
                      color: DockStyle.activeFill,
                      shape: BoxShape.circle,
                    ),
                  ),
                ),
              Row(
                children: [
                  for (var index = 0; index < items.length; index++)
                    Expanded(
                      child: _NavIcon(
                        index: index,
                        item: items[index],
                        selected: index == currentIndex,
                        onTap: () => onSelected(index),
                      ),
                    ),
                ],
              ),
            ],
          );
        },
      ),
    );
  }
}

class _NavIcon extends StatelessWidget {
  const _NavIcon({
    required this.index,
    required this.item,
    required this.selected,
    required this.onTap,
  });

  final int index;
  final NavDockItem item;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    selected: selected,
    label: item.label,
    child: Tooltip(
      message: item.label,
      child: ExcludeSemantics(
        child: InkResponse(
          key: ValueKey('nav-$index'),
          onTap: onTap,
          radius: DockStyle.itemSize / 2,
          containedInkWell: false,
          highlightShape: BoxShape.circle,
          child: SizedBox(
            height: DockStyle.pillHeight,
            child: Center(
              child: Icon(
                item.icon,
                size: 24,
                color: selected ? Colors.white : DockStyle.idleIcon,
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

/// Tombol bulat kanan. Ikon "+" berputar 45° menjadi "×" saat menu terbuka.
class _ActionButton extends StatelessWidget {
  const _ActionButton({required this.turns, required this.onPressed});

  final Animation<double> turns;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    const size = DockStyle.actionSize;
    return Semantics(
      button: true,
      label: 'Menu aksi',
      child: Tooltip(
        message: 'Menu aksi',
        child: GlassSurface(
          borderRadius: BorderRadius.circular(size / 2),
          height: size,
          child: SizedBox(
            width: size,
            height: size,
            child: Material(
              color: Colors.transparent,
              shape: const CircleBorder(),
              child: InkWell(
                key: const ValueKey('dock-action'),
                customBorder: const CircleBorder(),
                onTap: onPressed,
                child: Center(
                  child: RotationTransition(
                    turns: Tween<double>(begin: 0, end: 0.125).animate(turns),
                    child: const Icon(
                      Icons.add_rounded,
                      size: 30,
                      color: Colors.white,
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

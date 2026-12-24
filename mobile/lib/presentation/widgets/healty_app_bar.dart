import 'package:flutter/material.dart';

import '../../core/widgets/header/curved_header_surface.dart';
import '../../core/widgets/header/header_theme.dart';
import 'shell_header_scope.dart';
import 'sos_badge_button.dart';
import 'sos_countdown_sheet.dart';

export '../../core/widgets/header/curved_header_surface.dart' show HeaderTone;

/// Header seragam untuk semua halaman selain beranda: latar melengkung biru
/// brand, tombol kembali, judul (dan subjudul opsional), aksi, dan SOS merah.
///
/// Gaya judul diatur di sini saja; layar cukup memberi teks.
class HealtyAppBar extends StatelessWidget implements PreferredSizeWidget {
  const HealtyAppBar({
    super.key,
    required this.title,
    this.subtitle,
    this.actions = const [],
    this.bottom,
    this.onBack,
    this.showSos = true,
    this.tone = HeaderTone.brand,
  });

  static const double _toolbarHeight = 60;
  static const double _bottomInset = 16;

  final String title;
  final String? subtitle;
  final List<Widget> actions;

  /// Konten tambahan di bawah judul, di dalam lengkungan (mis. tab).
  final PreferredSizeWidget? bottom;

  /// Dipanggil saat tombol kembali ditekan. Bila null, memakai kembali milik
  /// shell (antar-tab) atau `Navigator.maybePop`.
  final VoidCallback? onBack;
  final bool showSos;
  final HeaderTone tone;

  @override
  Size get preferredSize => Size.fromHeight(
    _toolbarHeight + _bottomInset + 4 + (bottom?.preferredSize.height ?? 0),
  );

  VoidCallback? _resolveBack(BuildContext context, ShellHeaderScope? scope) {
    if (onBack != null) return onBack;
    if (scope?.onBack != null) return scope!.onBack;
    if (Navigator.canPop(context)) return () => Navigator.maybePop(context);
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final scope = ShellHeaderScope.maybeOf(context);
    final back = _resolveBack(context, scope);
    return CurvedHeaderSurface(
      tone: tone,
      child: HeaderForeground(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SizedBox(
              height: _toolbarHeight,
              child: Row(
                children: [
                  if (back != null) ...[
                    HeaderCircleButton(
                      icon: Icons.arrow_back_rounded,
                      tooltip: 'Kembali',
                      onPressed: back,
                    ),
                    const SizedBox(width: 12),
                  ] else
                    const SizedBox(width: 12),
                  Expanded(
                    child: _HeaderTitle(title: title, subtitle: subtitle),
                  ),
                  ...actions,
                  ...?scope?.extraActions,
                  if (showSos)
                    Padding(
                      padding: const EdgeInsets.only(left: 4, right: 4),
                      child: SosBadgeButton(
                        size: 34,
                        onPressed: () => showSosCountdownSheet(
                          context,
                          triggerSource: 'manual_sos',
                        ),
                      ),
                    ),
                ],
              ),
            ),
            if (bottom != null) ...[const SizedBox(height: 6), bottom!],
          ],
        ),
      ),
    );
  }
}

class _HeaderTitle extends StatelessWidget {
  const _HeaderTitle({required this.title, this.subtitle});

  final String title;
  final String? subtitle;

  @override
  Widget build(BuildContext context) => Semantics(
    header: true,
    child: Column(
      mainAxisSize: MainAxisSize.min,
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          // Judul panjang boleh 2 baris bila tanpa subjudul, agar tidak terpotong.
          maxLines: subtitle == null ? 2 : 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontFamily: 'Outfit',
            fontSize: title.length > 26 ? 17 : 19,
            height: 1.15,
            letterSpacing: -0.2,
            fontWeight: FontWeight.w800,
            color: Colors.white,
          ),
        ),
        if (subtitle != null) ...[
          const SizedBox(height: 2),
          Text(
            subtitle!,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w500,
              color: Colors.white.withValues(alpha: 0.78),
            ),
          ),
        ],
      ],
    ),
  );
}

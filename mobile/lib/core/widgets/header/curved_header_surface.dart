import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../theme/app_colors.dart';

/// Nada warna header. `brand` untuk semua halaman, `danger` untuk layar SOS,
/// `dark` untuk layar media (video, gambar layar penuh).
enum HeaderTone {
  brand(AppColors.headerBrand),
  danger(AppColors.headerDanger),
  dark(AppColors.headerDark);

  const HeaderTone(this.colors);
  final List<Color> colors;
}

/// Latar header melengkung yang dipakai seluruh aplikasi: gradien biru brand,
/// sudut bawah membulat, dan meluas ke belakang status bar.
///
/// Sengaja ringan: satu gradien + dua lingkaran dekoratif tanpa blur
/// (BackdropFilter mahal di perangkat kelas bawah).
class CurvedHeaderSurface extends StatelessWidget {
  const CurvedHeaderSurface({
    super.key,
    required this.child,
    this.tone = HeaderTone.brand,
    this.padding = const EdgeInsets.fromLTRB(8, 4, 8, 16),
  });

  static const double radius = 28;

  final Widget child;
  final HeaderTone tone;
  final EdgeInsets padding;

  @override
  Widget build(BuildContext context) => AnnotatedRegion<SystemUiOverlayStyle>(
    value: SystemUiOverlayStyle.light.copyWith(
      statusBarColor: Colors.transparent,
    ),
    child: RepaintBoundary(
      child: DecoratedBox(
        decoration: BoxDecoration(
          gradient: LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: tone.colors,
          ),
          borderRadius: const BorderRadius.vertical(
            bottom: Radius.circular(radius),
          ),
          boxShadow: const [
            BoxShadow(
              color: Color(0x14061D2B),
              blurRadius: 14,
              offset: Offset(0, 4),
            ),
          ],
        ),
        child: ClipRRect(
          borderRadius: const BorderRadius.vertical(
            bottom: Radius.circular(radius),
          ),
          child: Stack(
            children: [
              const Positioned(top: -60, right: -40, child: _Glow(size: 170)),
              const Positioned(bottom: -70, left: -30, child: _Glow(size: 140)),
              SafeArea(
                bottom: false,
                child: Padding(padding: padding, child: child),
              ),
            ],
          ),
        ),
      ),
    ),
  );
}

class _Glow extends StatelessWidget {
  const _Glow({required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => IgnorePointer(
    child: SizedBox.square(
      dimension: size,
      child: const DecoratedBox(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: Color(0x0AFFFFFF),
        ),
      ),
    ),
  );
}

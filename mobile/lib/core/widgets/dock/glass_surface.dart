import 'package:flutter/material.dart';

import 'dock_style.dart';

/// Permukaan dock: isian gelap pekat, garis tepi, dan bayangan lembut.
/// Bayangan ditaruh di luar [ClipRRect] agar tidak terpotong.
class GlassSurface extends StatelessWidget {
  const GlassSurface({
    super.key,
    required this.child,
    required this.borderRadius,
    this.padding = EdgeInsets.zero,
    this.height,
    this.constraintsWidth,
  });

  final Widget child;
  final BorderRadius borderRadius;
  final EdgeInsetsGeometry padding;
  final double? height;

  /// Lebar maksimum; null berarti mengikuti constraint induk.
  final double? constraintsWidth;

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: borderRadius,
        boxShadow: highContrast
            ? null
            : const [
                BoxShadow(
                  color: DockStyle.glassShadow,
                  blurRadius: 28,
                  offset: Offset(0, 12),
                ),
              ],
      ),
      child: ClipRRect(
        borderRadius: borderRadius,
        // Tanpa BackdropFilter: blur sigma 24 dihitung ulang tiap frame saat
        // konten di-scroll di bawah dock (mahal di HP kelas bawah), padahal isian
        // dock sudah hampir buram sehingga blur nyaris tak terlihat.
        child: RepaintBoundary(
          child: Container(
            constraints: constraintsWidth == null
                ? null
                : BoxConstraints(maxWidth: constraintsWidth!),
            height: height,
            padding: padding,
            decoration: BoxDecoration(
              color: highContrast
                  ? DockStyle.glassFillHighContrast
                  : DockStyle.glassFill,
              borderRadius: borderRadius,
              border: Border.all(
                color: highContrast ? Colors.white : DockStyle.glassBorder,
                width: highContrast ? 1.5 : 1,
              ),
            ),
            child: child,
          ),
        ),
      ),
    );
  }
}

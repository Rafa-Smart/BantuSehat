import 'dart:ui';

import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

class FrostedGlassCard extends StatelessWidget {
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final double radius;
  final bool enableDoubleBezel;
  final bool enableBackdropBlur;
  final bool useRepaintBoundary;
  final Color? fillColor;
  final Color? backgroundColor;
  final Color? borderColor;
  final double? borderWidth;
  final BorderRadiusGeometry? borderRadius;

  const FrostedGlassCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(20),
    this.radius = 24,
    this.enableDoubleBezel = false,
    this.enableBackdropBlur = false,
    this.useRepaintBoundary = true,
    this.fillColor,
    this.backgroundColor,
    this.borderColor,
    this.borderWidth,
    this.borderRadius,
  });

  @override
  Widget build(BuildContext context) {
    final corners = (borderRadius ?? BorderRadius.circular(radius)).resolve(
      Directionality.of(context),
    );
    final highContrast = MediaQuery.highContrastOf(context);
    final requestedFill =
        backgroundColor ?? fillColor ?? Colors.white.withValues(alpha: 0.82);
    final fill = highContrast
        ? Color.alphaBlend(requestedFill, Colors.white)
        : requestedFill;
    final edge =
        borderColor ??
        (highContrast ? AppColors.textMain : const Color(0xFFE5EEF3));
    final edgeWidth = borderWidth ?? (highContrast ? 1.5 : 1);
    final bezelInset = enableDoubleBezel ? 3.0 : 0.0;
    Radius insetRadius(Radius radius) => Radius.elliptical(
      (radius.x - bezelInset).clamp(0.0, double.infinity).toDouble(),
      (radius.y - bezelInset).clamp(0.0, double.infinity).toDouble(),
    );
    final innerCorners = BorderRadius.only(
      topLeft: insetRadius(corners.topLeft),
      topRight: insetRadius(corners.topRight),
      bottomLeft: insetRadius(corners.bottomLeft),
      bottomRight: insetRadius(corners.bottomRight),
    );
    final content = Container(
      margin: EdgeInsets.all(bezelInset),
      decoration: BoxDecoration(
        borderRadius: innerCorners,
        border: enableDoubleBezel
            ? Border.all(color: Colors.white.withValues(alpha: 0.6))
            : null,
      ),
      padding: padding,
      child: child,
    );
    final card = Material(
      color: fill,
      shape: RoundedRectangleBorder(
        borderRadius: corners,
        side: BorderSide(color: edge, width: edgeWidth),
      ),
      child: onTap == null
          ? content
          : InkWell(onTap: onTap, borderRadius: corners, child: content),
    );
    final surface = enableBackdropBlur && !highContrast
        ? BackdropFilter(
            filter: ImageFilter.blur(sigmaX: 8, sigmaY: 8),
            child: card,
          )
        : card;
    final clippedSurface = ClipRRect(borderRadius: corners, child: surface);

    return DecoratedBox(
      decoration: BoxDecoration(
        borderRadius: corners,
        boxShadow: highContrast
            ? const []
            : const [
                BoxShadow(
                  color: Color(0x0B0A3248),
                  blurRadius: 18,
                  offset: Offset(0, 7),
                ),
              ],
      ),
      child: useRepaintBoundary
          ? RepaintBoundary(child: clippedSurface)
          : clippedSurface,
    );
  }
}

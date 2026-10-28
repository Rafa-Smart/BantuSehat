import 'dart:ui';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_decorations.dart';

class FrostedGlassCard extends StatefulWidget {
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsetsGeometry padding;
  final double radius;
  final bool enableDoubleBezel;
  final Color? fillColor;
  final Color? backgroundColor;
  final Color? borderColor;
  final BorderRadiusGeometry? borderRadius;

  const FrostedGlassCard({
    super.key,
    required this.child,
    this.onTap,
    this.padding = const EdgeInsets.all(18.0),
    this.radius = 28.0,
    this.enableDoubleBezel = true,
    this.fillColor,
    this.backgroundColor,
    this.borderColor,
    this.borderRadius,
  });

  @override
  State<FrostedGlassCard> createState() => _FrostedGlassCardState();
}

class _FrostedGlassCardState extends State<FrostedGlassCard>
    with SingleTickerProviderStateMixin {
  late AnimationController _controller;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 140),
    );
    _scaleAnimation = Tween<double>(begin: 1.0, end: 0.98).animate(
      CurvedAnimation(parent: _controller, curve: Curves.easeOutCubic),
    );
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _handleTapDown(TapDownDetails _) {
    if (widget.onTap != null) {
      HapticFeedback.lightImpact();
      _controller.forward();
    }
  }

  void _handleTapUp(TapUpDetails _) {
    if (widget.onTap != null) {
      _controller.reverse();
      widget.onTap!();
    }
  }

  void _handleTapCancel() {
    if (widget.onTap != null) {
      _controller.reverse();
    }
  }

  @override
  Widget build(BuildContext context) {
    final effectiveRadius = widget.borderRadius is BorderRadius
        ? (widget.borderRadius as BorderRadius).topLeft.x
        : widget.radius;
    final effectiveFill = widget.backgroundColor ?? widget.fillColor;

    final innerCore = ClipRRect(
      borderRadius: widget.borderRadius ?? BorderRadius.circular(effectiveRadius),
      child: BackdropFilter(
        filter: ImageFilter.blur(sigmaX: 22.0, sigmaY: 22.0),
        child: Container(
          decoration: widget.borderColor != null
              ? BoxDecoration(
                  color: effectiveFill ?? Colors.white.withValues(alpha: 0.05),
                  borderRadius: widget.borderRadius ?? BorderRadius.circular(effectiveRadius),
                  border: Border.all(color: widget.borderColor!),
                )
              : AppDecorations.glassInner(
                  radius: effectiveRadius,
                  fillColor: effectiveFill,
                ),
          padding: widget.padding,
          child: widget.child,
        ),
      ),
    );

    Widget content = (widget.enableDoubleBezel && widget.borderColor == null)
        ? Container(
            decoration: AppDecorations.doubleBezelOuter(radius: effectiveRadius + 4.0),
            padding: const EdgeInsets.all(3.5),
            child: innerCore,
          )
        : innerCore;

    if (widget.onTap == null) {
      return content;
    }

    return GestureDetector(
      onTapDown: _handleTapDown,
      onTapUp: _handleTapUp,
      onTapCancel: _handleTapCancel,
      child: ScaleTransition(
        scale: _scaleAnimation,
        child: content,
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';

class ButtonInButton extends StatefulWidget {
  final String label;
  final VoidCallback? onTap;
  final VoidCallback? onPressed;
  final IconData? icon;
  final IconData trailingIcon;
  final Color backgroundColor;
  final Color textColor;
  final bool isLoading;

  const ButtonInButton({
    super.key,
    required this.label,
    this.onTap,
    this.onPressed,
    this.icon,
    this.trailingIcon = Icons.arrow_forward_rounded,
    this.backgroundColor = AppColors.navy800,
    this.textColor = Colors.white,
    this.isLoading = false,
  });

  @override
  State<ButtonInButton> createState() => _ButtonInButtonState();
}

class _ButtonInButtonState extends State<ButtonInButton>
    with SingleTickerProviderStateMixin {
  late AnimationController _anim;
  late Animation<double> _scale;

  @override
  void initState() {
    super.initState();
    _anim = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 120),
    );
    _scale = Tween<double>(begin: 1.0, end: 0.97).animate(
      CurvedAnimation(parent: _anim, curve: Curves.easeOutCubic),
    );
  }

  @override
  void dispose() {
    _anim.dispose();
    super.dispose();
  }

  void _onTapDown(TapDownDetails _) {
    if (!widget.isLoading) {
      HapticFeedback.lightImpact();
      _anim.forward();
    }
  }

  void _onTapUp(TapUpDetails _) {
    if (!widget.isLoading) {
      _anim.reverse();
      final callback = widget.onTap ?? widget.onPressed;
      if (callback != null) {
        callback();
      }
    }
  }

  void _onTapCancel() {
    if (!widget.isLoading) {
      _anim.reverse();
    }
  }

  @override
  Widget build(BuildContext context) {
    final displayIcon = widget.icon ?? widget.trailingIcon;

    return GestureDetector(
      onTapDown: _onTapDown,
      onTapUp: _onTapUp,
      onTapCancel: _onTapCancel,
      child: ScaleTransition(
        scale: _scale,
        child: Container(
          height: 52,
          padding: const EdgeInsets.symmetric(horizontal: 14),
          decoration: BoxDecoration(
            color: widget.backgroundColor,
            borderRadius: BorderRadius.circular(26),
            border: Border.all(
              color: Colors.white.withValues(alpha: 0.12),
              width: 1.0,
            ),
            boxShadow: [
              BoxShadow(
                color: Colors.black.withValues(alpha: 0.25),
                blurRadius: 16,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Flexible(
                child: Text(
                  widget.label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.titleMedium.copyWith(
                    color: widget.textColor,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              const SizedBox(width: 8),
              Container(
                width: 34,
                height: 34,
                decoration: const BoxDecoration(
                  color: AppColors.sky500,
                  shape: BoxShape.circle,
                ),
                child: widget.isLoading
                    ? const Padding(
                        padding: EdgeInsets.all(8.0),
                        child: CircularProgressIndicator(
                          strokeWidth: 2,
                          valueColor: AlwaysStoppedAnimation<Color>(Colors.white),
                        ),
                      )
                    : Icon(
                        displayIcon,
                        size: 18,
                        color: Colors.white,
                      ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

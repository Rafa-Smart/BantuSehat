import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import 'frosted_glass_card.dart';

class FocusOverlayComparisonSlider extends StatefulWidget {
  final File originalImage;
  final String? focusOverlayNetworkUrl;
  final Uint8List? focusOverlayBytes;
  final double height;

  const FocusOverlayComparisonSlider({
    super.key,
    required this.originalImage,
    this.focusOverlayNetworkUrl,
    this.focusOverlayBytes,
    this.height = 240.0,
  });

  @override
  State<FocusOverlayComparisonSlider> createState() =>
      _FocusOverlayComparisonSliderState();
}

class _FocusOverlayComparisonSliderState
    extends State<FocusOverlayComparisonSlider> {
  double _dividerPosition = 0.5; // Range 0.0 to 1.0
  final FocusNode _dividerFocusNode = FocusNode(debugLabel: 'Pembatas gambar');

  @override
  void initState() {
    super.initState();
    _dividerFocusNode.addListener(_onDividerFocusChanged);
  }

  void _onDividerFocusChanged() {
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _dividerFocusNode.removeListener(_onDividerFocusChanged);
    _dividerFocusNode.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      padding: const EdgeInsets.all(12.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          LayoutBuilder(
            builder: (context, constraints) {
              final title = Semantics(
                header: true,
                child: Text(
                  'Perbandingan foto',
                  style: AppTypography.titleMedium.copyWith(fontSize: 14.5),
                ),
              );
              final instruction = Container(
                decoration: BoxDecoration(
                  color: highContrast
                      ? Colors.white
                      : AppColors.sky500.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(999.0),
                  border: highContrast
                      ? Border.all(color: AppColors.textMain, width: 1.5)
                      : null,
                ),
                padding: const EdgeInsets.symmetric(
                  horizontal: 8.0,
                  vertical: 3.0,
                ),
                child: Text(
                  'Geser pembatas',
                  style: AppTypography.eyebrowTag.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    fontSize: 12,
                  ),
                ),
              );
              final useStackedLayout =
                  constraints.maxWidth < 320 ||
                  MediaQuery.textScalerOf(context).scale(14) > 16;

              if (useStackedLayout) {
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [title, const SizedBox(height: 6), instruction],
                );
              }

              return Row(
                children: [
                  Expanded(child: title),
                  const SizedBox(width: 8),
                  instruction,
                ],
              );
            },
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              _buildLegend(Icons.image_outlined, 'Foto asli'),
              _buildLegend(
                Icons.center_focus_strong_rounded,
                'Area fokus model',
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(20.0),
            child: SizedBox(
              height: widget.height,
              width: double.infinity,
              child: LayoutBuilder(
                builder: (context, constraints) {
                  final width = constraints.maxWidth;
                  final splitX = width * _dividerPosition;
                  final decodeWidth =
                      (width * MediaQuery.devicePixelRatioOf(context))
                          .ceil()
                          .clamp(1, 1200)
                          .toInt();

                  return Stack(
                    fit: StackFit.expand,
                    children: [
                      // Under layer: Citra Asli
                      Image.file(
                        widget.originalImage,
                        fit: BoxFit.cover,
                        cacheWidth: decodeWidth,
                        semanticLabel: 'Foto asli',
                        errorBuilder: (_, _, _) => _buildUnavailableOverlay(
                          'Foto asli tidak dapat ditampilkan.',
                        ),
                      ),

                      // Overlay hanya menampilkan kotak fokus yang dikirim backend.
                      ClipRect(
                        clipper: _HorizontalSplitClipper(splitX),
                        child: widget.focusOverlayBytes != null
                            ? Image.memory(
                                widget.focusOverlayBytes!,
                                fit: BoxFit.cover,
                                cacheWidth: decodeWidth,
                                semanticLabel: 'Perkiraan area fokus model',
                                errorBuilder: (_, _, _) =>
                                    _buildUnavailableOverlay(
                                      'Penanda area fokus tidak dapat ditampilkan.',
                                    ),
                              )
                            : (widget.focusOverlayNetworkUrl != null &&
                                      widget.focusOverlayNetworkUrl!.isNotEmpty
                                  ? Image.network(
                                      widget.focusOverlayNetworkUrl!,
                                      fit: BoxFit.cover,
                                      cacheWidth: decodeWidth,
                                      semanticLabel:
                                          'Perkiraan area fokus model',
                                      errorBuilder: (_, _, _) =>
                                          _buildUnavailableOverlay(),
                                    )
                                  : _buildUnavailableOverlay()),
                      ),

                      // Garis Pembatas Vertikal & Handle
                      Positioned(
                        left: splitX - 24,
                        top: 0,
                        bottom: 0,
                        child: Focus(
                          focusNode: _dividerFocusNode,
                          onKeyEvent: (_, event) {
                            if (event is! KeyDownEvent &&
                                event is! KeyRepeatEvent) {
                              return KeyEventResult.ignored;
                            }
                            final delta = switch (event.logicalKey) {
                              LogicalKeyboardKey.arrowLeft => -0.05,
                              LogicalKeyboardKey.arrowRight => 0.05,
                              _ => null,
                            };
                            if (delta == null) return KeyEventResult.ignored;
                            _adjustDivider(delta);
                            return KeyEventResult.handled;
                          },
                          child: Semantics(
                            slider: true,
                            focusable: true,
                            label: 'Posisi pembanding gambar',
                            value: '${(_dividerPosition * 100).round()}%',
                            hint: 'Geser, gunakan tombol panah kiri/kanan, atau atur melalui pembaca layar untuk membandingkan foto asli dan perkiraan area fokus.',
                            increasedValue:
                                '${((_dividerPosition + 0.05).clamp(0.05, 0.95) * 100).round()}%',
                            decreasedValue:
                                '${((_dividerPosition - 0.05).clamp(0.05, 0.95) * 100).round()}%',
                            onIncrease: () => _adjustDivider(0.05),
                            onDecrease: () => _adjustDivider(-0.05),
                            child: GestureDetector(
                              behavior: HitTestBehavior.opaque,
                              onHorizontalDragUpdate: (details) {
                                setState(() {
                                  _dividerPosition =
                                      (_dividerPosition +
                                              (details.delta.dx / width))
                                          .clamp(0.05, 0.95);
                                });
                              },
                              child: SizedBox(
                                width: 48,
                                child: Center(
                                  child: Container(
                                    width: 32,
                                    height: 32,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: Colors.white,
                                      boxShadow: const [
                                        BoxShadow(
                                          color: Color(0x33082838),
                                          blurRadius: 8.0,
                                          offset: Offset(0, 2),
                                        ),
                                      ],
                                      border: Border.all(
                                        color: AppColors.navy800,
                                        width: _dividerFocusNode.hasFocus
                                            ? 3
                                            : 1.5,
                                      ),
                                    ),
                                    child: const Icon(
                                      Icons.compare_arrows_rounded,
                                      size: 14,
                                      color: AppColors.navy800,
                                    ),
                                  ),
                                ),
                              ),
                            ),
                          ),
                        ),
                      ),
                    ],
                  );
                },
              ),
            ),
          ),
        ],
      ),
    );
  }

  void _adjustDivider(double delta) {
    setState(() {
      _dividerPosition = (_dividerPosition + delta).clamp(0.05, 0.95);
    });
  }

  Widget _buildLegend(IconData icon, String label) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : AppColors.sky100,
        borderRadius: BorderRadius.circular(999),
        border: highContrast
            ? Border.all(color: AppColors.textMain, width: 1.5)
            : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(
            icon,
            size: 14,
            color: highContrast ? AppColors.textMain : AppColors.navy700,
          ),
          const SizedBox(width: 5),
          Text(
            label,
            style: AppTypography.caption.copyWith(
              color: highContrast ? AppColors.textMain : AppColors.navy700,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildUnavailableOverlay([
    String message = 'Penanda area fokus tidak tersedia.',
  ]) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Semantics(
      container: true,
      liveRegion: true,
      label: message,
      child: ExcludeSemantics(
        child: Container(
          color: highContrast ? Colors.white : AppColors.navy800,
          alignment: Alignment.center,
          padding: const EdgeInsets.all(16),
          child: Text(
            message,
            textAlign: TextAlign.center,
            style: AppTypography.bodySmall.copyWith(
              color: highContrast ? AppColors.textMain : Colors.white,
            ),
          ),
        ),
      ),
    );
  }
}

class _HorizontalSplitClipper extends CustomClipper<Rect> {
  final double splitX;

  _HorizontalSplitClipper(this.splitX);

  @override
  Rect getClip(Size size) {
    return Rect.fromLTRB(splitX, 0, size.width, size.height);
  }

  @override
  bool shouldReclip(_HorizontalSplitClipper oldClipper) {
    return oldClipper.splitX != splitX;
  }
}

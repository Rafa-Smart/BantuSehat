import 'dart:io';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import '../theme/app_colors.dart';
import '../theme/app_typography.dart';
import 'frosted_glass_card.dart';

class XaiComparisonSlider extends StatefulWidget {
  final File originalImage;
  final String? gradcamNetworkUrl;
  final Uint8List? gradcamBytes;
  final double height;

  const XaiComparisonSlider({
    super.key,
    required this.originalImage,
    this.gradcamNetworkUrl,
    this.gradcamBytes,
    this.height = 240.0,
  });

  @override
  State<XaiComparisonSlider> createState() => _XaiComparisonSliderState();
}

class _XaiComparisonSliderState extends State<XaiComparisonSlider> {
  double _dividerPosition = 0.5; // Range 0.0 to 1.0

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(12.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Perbandingan XAI (Grad-CAM)',
                style: AppTypography.titleMedium.copyWith(fontSize: 14.5),
              ),
              Container(
                decoration: BoxDecoration(
                  color: AppColors.sky500.withValues(alpha: 0.15),
                  borderRadius: BorderRadius.circular(999.0),
                ),
                padding: const EdgeInsets.symmetric(horizontal: 8.0, vertical: 3.0),
                child: Text(
                  'Geser Slider ↔',
                  style: AppTypography.eyebrowTag.copyWith(
                    color: AppColors.sky500,
                    fontSize: 8.5,
                  ),
                ),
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

                  return Stack(
                    fit: StackFit.expand,
                    children: [
                      // Under layer: Citra Asli
                      Image.file(
                        widget.originalImage,
                        fit: BoxFit.cover,
                      ),

                      // Over layer: Heatmap XAI (jika ada bytes/url atau simulated overlay)
                      ClipRect(
                        clipper: _HorizontalSplitClipper(splitX),
                        child: widget.gradcamBytes != null
                            ? Image.memory(
                                widget.gradcamBytes!,
                                fit: BoxFit.cover,
                              )
                            : (widget.gradcamNetworkUrl != null &&
                                    widget.gradcamNetworkUrl!.isNotEmpty
                                ? Image.network(
                                    widget.gradcamNetworkUrl!,
                                    fit: BoxFit.cover,
                                    errorBuilder: (_, __, ___) => _buildSimulatedHeatmap(),
                                  )
                                : _buildSimulatedHeatmap()),
                      ),

                      // Garis Pembatas Vertikal & Handle
                      Positioned(
                        left: splitX - 14,
                        top: 0,
                        bottom: 0,
                        child: GestureDetector(
                          onHorizontalDragUpdate: (details) {
                            setState(() {
                              _dividerPosition = (_dividerPosition +
                                      (details.delta.dx / width))
                                  .clamp(0.05, 0.95);
                            });
                          },
                          child: Container(
                            width: 28,
                            color: Colors.transparent,
                            child: Center(
                              child: Container(
                                width: 28,
                                height: 28,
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
                                    width: 1.5,
                                  ),
                                ),
                                child: const Icon(
                                  Icons.code_rounded,
                                  size: 14,
                                  color: AppColors.navy800,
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

  Widget _buildSimulatedHeatmap() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.red.withValues(alpha: 0.35),
      ),
      child: Image.file(
        widget.originalImage,
        fit: BoxFit.cover,
        color: Colors.purple.withValues(alpha: 0.3),
        colorBlendMode: BlendMode.colorBurn,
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

import 'dart:math' as math;

import 'package:flutter/material.dart';

class PpgWaveform extends StatelessWidget {
  const PpgWaveform({super.key, required this.samples, this.repaint});

  final List<double> samples;
  final Listenable? repaint;

  @override
  Widget build(BuildContext context) => RepaintBoundary(
    child: Container(
      height: 84,
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
      decoration: BoxDecoration(
        color: const Color(0xFF0B1F33),
        borderRadius: BorderRadius.circular(14),
      ),
      child: CustomPaint(
        painter: _PpgWaveformPainter(samples: samples, repaint: repaint),
      ),
    ),
  );
}

class _PpgWaveformPainter extends CustomPainter {
  final List<double> samples;

  _PpgWaveformPainter({required this.samples, super.repaint});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = const Color(0xFF34D399)
      ..strokeWidth = 2.2
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;

    if (samples.length < 2) {
      final midY = size.height / 2;
      canvas.drawLine(Offset(0, midY), Offset(size.width, midY), paint);
      return;
    }

    final minVal = samples.reduce(math.min);
    final maxVal = samples.reduce(math.max);
    final range = (maxVal - minVal).abs() < 1e-6 ? 1.0 : (maxVal - minVal);

    final path = Path();
    for (var i = 0; i < samples.length; i++) {
      final x = (i / (samples.length - 1)) * size.width;
      final normalized = (samples[i] - minVal) / range;
      final y = size.height - (normalized * (size.height - 8) + 4);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
    }
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant _PpgWaveformPainter oldDelegate) =>
      samples != oldDelegate.samples;
}

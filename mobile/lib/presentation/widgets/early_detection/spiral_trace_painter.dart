import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/motor_assessment_service.dart';

class SpiralTracePainter extends CustomPainter {
  final List<SpiralPoint> points;
  final List<double> pointErrorsPx;

  SpiralTracePainter({
    required this.points,
    required this.pointErrorsPx,
    super.repaint,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final cx = size.width / 2;
    final cy = size.height / 2;

    // Guide Archimedes spiral (3 full turns: r = 8 + 6 * theta)
    final guidePaint = Paint()
      ..color = AppColors.sky300
      ..strokeWidth = 2.0
      ..style = PaintingStyle.stroke;
    final guide = Path();
    for (var i = 0; i <= 220; i++) {
      final theta = i * (6 * math.pi / 220);
      final r = 8.0 + 6.0 * theta;
      final x = cx + r * math.cos(theta);
      final y = cy + r * math.sin(theta);
      if (i == 0) {
        guide.moveTo(x, y);
      } else {
        guide.lineTo(x, y);
      }
    }
    canvas.drawPath(guide, guidePaint);
    canvas.drawCircle(Offset(cx, cy), 4, Paint()..color = AppColors.sky600);

    if (points.length < 2) return;
    for (var i = 1; i < points.length; i++) {
      final err = i < pointErrorsPx.length
          ? pointErrorsPx[i]
          : _instantErr(points[i], cx, cy);
      final segColor = err <= 6.0
          ? AppColors.triageGreen
          : (err <= 14.0 ? AppColors.amber600 : AppColors.rose600);
      canvas.drawLine(
        Offset(points[i - 1].x, points[i - 1].y),
        Offset(points[i].x, points[i].y),
        Paint()
          ..color = segColor
          ..strokeWidth = 3.2
          ..strokeCap = StrokeCap.round,
      );
    }
  }

  double _instantErr(SpiralPoint p, double cx, double cy) {
    final dx = p.x - cx;
    final dy = p.y - cy;
    final rActual = math.sqrt(dx * dx + dy * dy);
    var anglePos = math.atan2(dy, dx);
    if (anglePos < 0) anglePos += 2 * math.pi;
    var best = double.infinity;
    for (var k = 0; k <= 2; k++) {
      final rIdeal = 8.0 + 6.0 * (anglePos + 2 * math.pi * k);
      final d = (rActual - rIdeal).abs();
      if (d < best) best = d;
    }
    return best;
  }

  @override
  bool shouldRepaint(covariant SpiralTracePainter oldDelegate) => true;
}

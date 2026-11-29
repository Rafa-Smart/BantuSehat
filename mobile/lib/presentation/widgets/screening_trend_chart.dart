import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../domain/entities/screening_entities.dart';

/// Pure CustomPainter trend chart for ScreeningHistoryScreen (0 dependencies).
/// Paritas grafik tren skrining Web (screening-charts.tsx).
class ScreeningTrendChart extends StatelessWidget {
  final List<ScreeningRecordEntity> records;

  const ScreeningTrendChart({super.key, required this.records});

  @override
  Widget build(BuildContext context) {
    if (records.isEmpty) return const SizedBox.shrink();
    final latest = records.first;
    final version = latest.moduleVersion;
    if (version == null || version.isEmpty) return const SizedBox.shrink();
    final comparable = records
        .where(
          (record) =>
              record.moduleId == latest.moduleId &&
              record.moduleVersion == version,
        )
        .toList();
    if (comparable.length < 2) return const SizedBox.shrink();

    // Tampilkan maksimal 8 titik terbaru secara kronologis (lama -> baru).
    final ordered = comparable
        .take(8)
        .toList()
        .reversed
        .toList(growable: false);

    return Container(
      margin: const EdgeInsets.only(bottom: 14),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: const Color(0xFFBAE6FD)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.show_chart_rounded,
                size: 18,
                color: AppColors.sky500,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  'Tren Kategori Risiko: ${latest.moduleTitle} (v$version)',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF0F172A),
                  ),
                ),
              ),
              Text(
                '${ordered.length} pemeriksaan',
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w600,
                  color: Color(0xFF64748B),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          SizedBox(
            height: 110,
            width: double.infinity,
            child: CustomPaint(painter: _ScreeningTrendPainter(ordered)),
          ),
        ],
      ),
    );
  }
}

class _ScreeningTrendPainter extends CustomPainter {
  final List<ScreeningRecordEntity> points;

  _ScreeningTrendPainter(this.points);

  Color _colorForRisk(String riskLevel) {
    switch (riskLevel.toLowerCase()) {
      case 'emergency':
        return const Color(0xFFE11D48);
      case 'high':
        return const Color(0xFFEA580C);
      case 'medium':
        return const Color(0xFFD97706);
      default:
        return const Color(0xFF059669);
    }
  }

  @override
  void paint(Canvas canvas, Size size) {
    if (points.length < 2) return;

    const padLeft = 12.0;
    const padRight = 12.0;
    const padTop = 14.0;
    const padBottom = 18.0;

    final chartW = (size.width - padLeft - padRight)
        .clamp(1.0, double.infinity)
        .toDouble();
    final chartH = (size.height - padTop - padBottom)
        .clamp(1.0, double.infinity)
        .toDouble();

    final gridPaint = Paint()
      ..color = const Color(0xFFE2E8F0)
      ..strokeWidth = 1;
    for (var i = 0; i <= 2; i++) {
      final y = padTop + (chartH * i / 2);
      canvas.drawLine(
        Offset(padLeft, y),
        Offset(size.width - padRight, y),
        gridPaint,
      );
    }

    final offsets = <Offset>[];
    for (var i = 0; i < points.length; i++) {
      final x = padLeft + (chartW * i / (points.length - 1));
      final norm = switch (points[i].riskLevel) {
        'emergency' => 1.0,
        'high' => 2 / 3,
        'medium' => 1 / 3,
        _ => 0.0,
      };
      final y = padTop + chartH * (1.0 - norm);
      offsets.add(Offset(x, y));
    }

    final linePath = Path()..moveTo(offsets.first.dx, offsets.first.dy);
    for (var i = 1; i < offsets.length; i++) {
      linePath.lineTo(offsets[i].dx, offsets[i].dy);
    }
    final linePaint = Paint()
      ..color = AppColors.sky500
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.4
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;
    canvas.drawPath(linePath, linePaint);

    for (var i = 0; i < offsets.length; i++) {
      final dotColor = _colorForRisk(points[i].riskLevel);
      canvas.drawCircle(offsets[i], 5, Paint()..color = Colors.white);
      canvas.drawCircle(offsets[i], 3.8, Paint()..color = dotColor);
    }
  }

  @override
  bool shouldRepaint(covariant _ScreeningTrendPainter oldDelegate) =>
      oldDelegate.points != points;
}

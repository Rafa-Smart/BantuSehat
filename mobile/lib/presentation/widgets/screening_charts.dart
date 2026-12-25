// Pure Flutter CustomPainter clinical charts (Ponytail Architecture — zero chart dependencies).
// Covers: BarComparisonChart, AudiogramCurveChart, QuadrantHeatmapChart,
// StatokinesigramPlot, SpectrumBarChart, and SparklineTrendChart.

import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';

class BarChartItem {
  final String label;
  final double value;
  final double maxValue;
  final String valueText;
  final Color color;

  const BarChartItem({
    required this.label,
    required this.value,
    required this.maxValue,
    required this.valueText,
    required this.color,
  });
}

class BarComparisonChart extends StatelessWidget {
  final String title;
  final List<BarChartItem> items;

  const BarComparisonChart({
    super.key,
    required this.title,
    required this.items,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: AppTypography.titleMedium),
          const SizedBox(height: 10),
          for (final item in items) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    item.label,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.textMain,
                    ),
                  ),
                ),
                Text(
                  item.valueText,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            ClipRRect(
              borderRadius: BorderRadius.circular(6),
              child: LinearProgressIndicator(
                value: item.maxValue > 0
                    ? (item.value / item.maxValue).clamp(0.0, 1.0)
                    : 0.0,
                minHeight: 9,
                backgroundColor: AppColors.sky100,
                valueColor: AlwaysStoppedAnimation<Color>(item.color),
              ),
            ),
            const SizedBox(height: 8),
          ],
        ],
      ),
    );
  }
}

class AudiogramCurveChart extends StatelessWidget {
  final List<int> frequenciesHz;
  final Map<int, double?> rightRelDb;
  final Map<int, double?> leftRelDb;

  const AudiogramCurveChart({
    super.key,
    required this.frequenciesHz,
    required this.rightRelDb,
    required this.leftRelDb,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Wrap (bukan Row) agar judul panjang turun baris di layar sempit,
          // sama seperti `flex-wrap` di versi web.
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            crossAxisAlignment: WrapCrossAlignment.center,
            spacing: 8,
            runSpacing: 4,
            children: [
              Text(
                'Batas Dengar per Nada (Perkiraan)',
                style: AppTypography.titleMedium,
              ),
              Text(
                'O Kanan  ·  X Kiri',
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
          Text(
            'Skala volume (-36 dB pelan s.d. 0 dB jelas) · Bukan satuan resmi dB HL',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 170,
            child: CustomPaint(
              painter: _AudiogramPainter(
                frequenciesHz: frequenciesHz,
                rightRelDb: rightRelDb,
                leftRelDb: leftRelDb,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _AudiogramPainter extends CustomPainter {
  final List<int> frequenciesHz;
  final Map<int, double?> rightRelDb;
  final Map<int, double?> leftRelDb;

  const _AudiogramPainter({
    required this.frequenciesHz,
    required this.rightRelDb,
    required this.leftRelDb,
  });

  @override
  void paint(Canvas canvas, Size size) {
    const padLeft = 36.0;
    const padRight = 14.0;
    const padTop = 12.0;
    const padBottom = 26.0;
    final plotW = math.max(10.0, size.width - padLeft - padRight);
    final plotH = math.max(10.0, size.height - padTop - padBottom);

    final gridPaint = Paint()
      ..color = AppColors.sky200
      ..strokeWidth = 1;

    // Horizontal grid lines: -36 (top, sensitive) to 0 (bottom, louder needed)
    for (final db in const [-36, -24, -12, 0]) {
      final t = (db + 36) / 36.0;
      final y = padTop + t * plotH;
      canvas.drawLine(
        Offset(padLeft, y),
        Offset(padLeft + plotW, y),
        gridPaint,
      );
      _drawText(canvas, '${db}dB', Offset(0, y - 6), 9.5, AppColors.textMuted);
    }

    if (frequenciesHz.isEmpty) return;

    double xForIndex(int idx) {
      if (frequenciesHz.length == 1) return padLeft + plotW / 2;
      return padLeft + (idx / (frequenciesHz.length - 1)) * plotW;
    }

    double yForDb(double db) {
      final clamped = db.clamp(-36.0, 0.0);
      return padTop + ((clamped + 36.0) / 36.0) * plotH;
    }

    for (var i = 0; i < frequenciesHz.length; i++) {
      final x = xForIndex(i);
      canvas.drawLine(Offset(x, padTop), Offset(x, padTop + plotH), gridPaint);
      final hz = frequenciesHz[i];
      final label = hz >= 1000 ? '${hz ~/ 1000}k' : '$hz';
      _drawText(
        canvas,
        label,
        Offset(x - 10, padTop + plotH + 6),
        9.5,
        AppColors.textMuted,
      );
    }

    _drawSeries(
      canvas,
      rightRelDb,
      xForIndex,
      yForDb,
      AppColors.rose600,
      isCircle: true,
    );
    _drawSeries(
      canvas,
      leftRelDb,
      xForIndex,
      yForDb,
      AppColors.navy700,
      isCircle: false,
    );
  }

  void _drawSeries(
    Canvas canvas,
    Map<int, double?> data,
    double Function(int) xForIndex,
    double Function(double) yForDb,
    Color color, {
    required bool isCircle,
  }) {
    final linePaint = Paint()
      ..color = color
      ..strokeWidth = 2.2
      ..style = PaintingStyle.stroke;

    Offset? prev;
    for (var i = 0; i < frequenciesHz.length; i++) {
      final val = data[frequenciesHz[i]];
      if (val == null) {
        prev = null;
        continue;
      }
      final pt = Offset(xForIndex(i), yForDb(val));
      if (prev != null) {
        canvas.drawLine(prev, pt, linePaint);
      }
      prev = pt;
      if (isCircle) {
        canvas.drawCircle(pt, 5.0, linePaint);
      } else {
        canvas.drawLine(
          pt + const Offset(-4.5, -4.5),
          pt + const Offset(4.5, 4.5),
          linePaint,
        );
        canvas.drawLine(
          pt + const Offset(4.5, -4.5),
          pt + const Offset(-4.5, 4.5),
          linePaint,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _AudiogramPainter oldDelegate) => true;
}

class QuadrantHeatmapChart extends StatelessWidget {
  final String title;
  final Map<String, double> rightSeenRatio;
  final Map<String, double> leftSeenRatio;

  const QuadrantHeatmapChart({
    super.key,
    required this.title,
    required this.rightSeenRatio,
    required this.leftSeenRatio,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(title, style: AppTypography.titleMedium),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: _SingleEyeQuadrant(
                  label: 'Mata Kanan',
                  ratios: rightSeenRatio,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: _SingleEyeQuadrant(
                  label: 'Mata Kiri',
                  ratios: leftSeenRatio,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SingleEyeQuadrant extends StatelessWidget {
  final String label;
  final Map<String, double> ratios;

  const _SingleEyeQuadrant({required this.label, required this.ratios});

  Color _cellColor(double ratio) {
    if (ratio >= 0.85) return const Color(0xFFD1FAE5);
    if (ratio >= 0.5) return const Color(0xFFFEF3C7);
    return const Color(0xFFFEE2E2);
  }

  Color _textColor(double ratio) {
    if (ratio >= 0.85) return AppColors.triageGreen;
    if (ratio >= 0.5) return AppColors.triageYellow;
    return AppColors.triageRed;
  }

  @override
  Widget build(BuildContext context) {
    Widget tile(String key, String shortLabel) {
      final r = (ratios[key] ?? 1.0).clamp(0.0, 1.0);
      return Container(
        height: 46,
        alignment: Alignment.center,
        decoration: BoxDecoration(
          color: _cellColor(r),
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: _textColor(r).withValues(alpha: 0.3)),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Text(
              shortLabel,
              style: TextStyle(fontSize: 10, color: _textColor(r)),
            ),
            Text(
              '${(r * 100).round()}%',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w800,
                color: _textColor(r),
              ),
            ),
          ],
        ),
      );
    }

    return Column(
      children: [
        Text(
          label,
          style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 6),
        Row(
          children: [
            Expanded(child: tile('upper_left', 'KA')),
            const SizedBox(width: 4),
            Expanded(child: tile('upper_right', 'KnA')),
          ],
        ),
        const SizedBox(height: 4),
        Row(
          children: [
            Expanded(child: tile('lower_left', 'KB')),
            const SizedBox(width: 4),
            Expanded(child: tile('lower_right', 'KnB')),
          ],
        ),
      ],
    );
  }
}

class StatokinesigramPlot extends StatelessWidget {
  final List<Offset> eyesOpenPoints;
  final List<Offset> eyesClosedPoints;

  const StatokinesigramPlot({
    super.key,
    required this.eyesOpenPoints,
    required this.eyesClosedPoints,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Statokinesigram 2D (ML vs AP)',
                style: AppTypography.titleMedium,
              ),
              Text(
                'Biru: Terbuka · Oranye: Tertutup',
                style: AppTypography.caption,
              ),
            ],
          ),
          const SizedBox(height: 10),
          Center(
            child: SizedBox(
              width: 210,
              height: 210,
              child: CustomPaint(
                painter: _StatokinesigramPainter(
                  eyesOpenPoints: eyesOpenPoints,
                  eyesClosedPoints: eyesClosedPoints,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StatokinesigramPainter extends CustomPainter {
  final List<Offset> eyesOpenPoints;
  final List<Offset> eyesClosedPoints;

  const _StatokinesigramPainter({
    required this.eyesOpenPoints,
    required this.eyesClosedPoints,
  });

  @override
  void paint(Canvas canvas, Size size) {
    final center = Offset(size.width / 2, size.height / 2);
    final radius = size.shortestSide * 0.44;

    final axisPaint = Paint()
      ..color = AppColors.sky300
      ..strokeWidth = 1;
    canvas.drawCircle(center, radius, axisPaint..style = PaintingStyle.stroke);
    canvas.drawCircle(center, radius * 0.5, axisPaint);
    canvas.drawLine(
      Offset(center.dx - radius, center.dy),
      Offset(center.dx + radius, center.dy),
      axisPaint,
    );
    canvas.drawLine(
      Offset(center.dx, center.dy - radius),
      Offset(center.dx, center.dy + radius),
      axisPaint,
    );

    final allPts = [...eyesOpenPoints, ...eyesClosedPoints];
    var maxAbs = 0.5;
    for (final p in allPts) {
      maxAbs = math.max(maxAbs, math.max(p.dx.abs(), p.dy.abs()));
    }

    void drawPath(List<Offset> pts, Color color) {
      if (pts.length < 2) return;
      final paint = Paint()
        ..color = color.withValues(alpha: 0.85)
        ..strokeWidth = 1.8
        ..style = PaintingStyle.stroke;
      final path = Path();
      for (var i = 0; i < pts.length; i++) {
        final px = center.dx + (pts[i].dx / maxAbs) * radius * 0.92;
        final py = center.dy - (pts[i].dy / maxAbs) * radius * 0.92;
        if (i == 0) {
          path.moveTo(px, py);
        } else {
          path.lineTo(px, py);
        }
      }
      canvas.drawPath(path, paint);
    }

    drawPath(eyesOpenPoints, AppColors.sky600);
    drawPath(eyesClosedPoints, AppColors.amber600);
  }

  @override
  bool shouldRepaint(covariant _StatokinesigramPainter oldDelegate) => true;
}

class SpectrumBarChart extends StatelessWidget {
  final String title;
  final List<({double freqHz, double power})> bins;
  final double? peakHz;

  const SpectrumBarChart({
    super.key,
    required this.title,
    required this.bins,
    this.peakHz,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(title, style: AppTypography.titleMedium),
              if (peakHz != null)
                Text(
                  'Puncak: ${peakHz!.toStringAsFixed(1)} Hz',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w700,
                  ),
                ),
            ],
          ),
          Text(
            'Sorotan pita 4–6 Hz (oranye) & 6–12 Hz (biru) · Grafik tes awal, bukan diagnosis',
            style: AppTypography.caption,
          ),
          const SizedBox(height: 10),
          SizedBox(
            height: 120,
            child: CustomPaint(painter: _SpectrumPainter(bins: bins)),
          ),
        ],
      ),
    );
  }
}

class _SpectrumPainter extends CustomPainter {
  final List<({double freqHz, double power})> bins;

  const _SpectrumPainter({required this.bins});

  @override
  void paint(Canvas canvas, Size size) {
    if (bins.isEmpty) return;
    const padBottom = 20.0;
    final plotH = math.max(10.0, size.height - padBottom);
    var maxPower = 0.0001;
    for (final b in bins) {
      if (b.power > maxPower) maxPower = b.power;
    }
    final barW = math.max(2.0, size.width / bins.length - 2);

    for (var i = 0; i < bins.length; i++) {
      final b = bins[i];
      final h = (b.power / maxPower).clamp(0.0, 1.0) * plotH;
      final x = (i / bins.length) * size.width;
      final color = (b.freqHz >= 4.0 && b.freqHz <= 6.0)
          ? AppColors.amber600
          : (b.freqHz > 6.0 && b.freqHz <= 12.0)
          ? AppColors.sky600
          : AppColors.sky300;
      canvas.drawRRect(
        RRect.fromRectAndRadius(
          Rect.fromLTWH(x, plotH - h, barW, h),
          const Radius.circular(3),
        ),
        Paint()..color = color,
      );
    }

    for (final tick in const [2, 4, 6, 8, 10, 12, 14]) {
      final idx = bins.indexWhere((b) => b.freqHz >= tick);
      if (idx >= 0) {
        final x = (idx / bins.length) * size.width;
        _drawText(
          canvas,
          '${tick}Hz',
          Offset(x, plotH + 4),
          9.0,
          AppColors.textMuted,
        );
      }
    }
  }

  @override
  bool shouldRepaint(covariant _SpectrumPainter oldDelegate) => true;
}

class SparklineTrendChart extends StatelessWidget {
  final String title;
  final List<double> values;
  final String unit;
  final Color color;

  const SparklineTrendChart({
    super.key,
    required this.title,
    required this.values,
    this.unit = '',
    this.color = AppColors.sky600,
  });

  @override
  Widget build(BuildContext context) {
    if (values.length < 2) return const SizedBox.shrink();
    final minV = values.reduce(math.min);
    final maxV = values.reduce(math.max);
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.surfaceOff,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                title,
                style: AppTypography.caption.copyWith(
                  fontWeight: FontWeight.w700,
                ),
              ),
              Text(
                '${minV.toStringAsFixed(1)}–${maxV.toStringAsFixed(1)} $unit',
                style: AppTypography.caption,
              ),
            ],
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 64,
            child: CustomPaint(
              painter: _SparklinePainter(values: values, color: color),
            ),
          ),
        ],
      ),
    );
  }
}

class _SparklinePainter extends CustomPainter {
  final List<double> values;
  final Color color;

  const _SparklinePainter({required this.values, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    if (values.length < 2) return;
    final minV = values.reduce(math.min);
    final maxV = values.reduce(math.max);
    final span = math.max(0.001, maxV - minV);
    final path = Path();
    final linePaint = Paint()
      ..color = color
      ..strokeWidth = 2.4
      ..style = PaintingStyle.stroke;
    final dotPaint = Paint()..color = color;

    for (var i = 0; i < values.length; i++) {
      final x = 6 + (i / (values.length - 1)) * (size.width - 12);
      final y =
          size.height - 8 - ((values[i] - minV) / span) * (size.height - 16);
      if (i == 0) {
        path.moveTo(x, y);
      } else {
        path.lineTo(x, y);
      }
      canvas.drawCircle(Offset(x, y), 3.5, dotPaint);
    }
    canvas.drawPath(path, linePaint);
  }

  @override
  bool shouldRepaint(covariant _SparklinePainter oldDelegate) => true;
}

void _drawText(
  Canvas canvas,
  String text,
  Offset offset,
  double fontSize,
  Color color,
) {
  final tp = TextPainter(
    text: TextSpan(
      text: text,
      style: TextStyle(
        fontSize: fontSize,
        color: color,
        fontWeight: FontWeight.w600,
      ),
    ),
    textDirection: TextDirection.ltr,
  )..layout();
  tp.paint(canvas, offset);
}

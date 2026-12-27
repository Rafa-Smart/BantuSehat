import 'dart:convert';
import 'dart:math' as math;
import 'dart:ui' as ui;

import '../../domain/services/color_plate_generator.dart';
import '../../domain/services/motor_assessment_service.dart';
import '../../domain/services/vision_suite_service.dart';

/// Gambar satu kartu warna ke [canvas]; dipakai layar tes dan gambar kecil lembar jawaban.
void paintColorPlate(ui.Canvas canvas, ui.Size size, ColorPlate plate) {
  final c = ui.Offset(size.width / 2, size.height / 2);
  final radius = size.shortestSide / 2;
  final paint = ui.Paint()..style = ui.PaintingStyle.fill;
  for (final d in plate.dots) {
    paint.color = ui.Color(0xFF000000 | d.rgb);
    canvas.drawCircle(
      ui.Offset(c.dx + d.x * radius, c.dy + d.y * radius),
      d.r * radius,
      paint,
    );
  }
}

const _amslerColor = {
  'wavy': ui.Color(0xFFFBBF24),
  'scotoma': ui.Color(0xFFF43F5E),
  'blur': ui.Color(0xFF94A3B8),
};

/// Kisi Amsler dengan kotak yang ditandai pasien (warna per jenis gangguan).
/// [marks]: kunci `R{r}C{c}` -> nama jenis tanda (`wavy`, `scotoma`, `blur`).
void paintAmslerGrid(
  ui.Canvas canvas,
  ui.Size size,
  Map<String, String> marks,
) {
  const n = amslerGridDimension;
  final cell = size.width / n;
  canvas.drawRect(
    ui.Offset.zero & size,
    ui.Paint()..color = const ui.Color(0xFFFFFFFF),
  );
  final fill = ui.Paint();
  for (final e in marks.entries) {
    final m = RegExp(r'^R(\d+)C(\d+)$').firstMatch(e.key);
    if (m == null) continue;
    fill.color = _amslerColor[e.value] ?? const ui.Color(0xFF94A3B8);
    canvas.drawRect(
      ui.Rect.fromLTWH(
        int.parse(m[2]!) * cell,
        int.parse(m[1]!) * cell,
        cell,
        cell,
      ),
      fill,
    );
  }
  final line = ui.Paint()
    ..color = const ui.Color(0xFF334155)
    ..strokeWidth = 0.6;
  for (var i = 0; i <= n; i++) {
    canvas.drawLine(
      ui.Offset(i * cell, 0),
      ui.Offset(i * cell, size.height),
      line,
    );
    canvas.drawLine(
      ui.Offset(0, i * cell),
      ui.Offset(size.width, i * cell),
      line,
    );
  }
}

/// Spiral panduan (abu-abu) dan goresan pasien (biru) pada kanvas gambar berukuran [canvasSize].
void paintSpiralTrace(
  ui.Canvas canvas,
  ui.Size size,
  List<SpiralPoint> points,
  double canvasSize,
) {
  final k = size.width / canvasSize;
  canvas.drawRect(
    ui.Offset.zero & size,
    ui.Paint()..color = const ui.Color(0xFFFFFFFF),
  );
  final c = canvasSize / 2;
  final guide = ui.Path();
  for (var i = 0; i <= 180; i++) {
    final a = i / 180 * 6 * math.pi;
    final r = 8 + 6 * a;
    final x = (c + r * math.cos(a)) * k;
    final y = (c + r * math.sin(a)) * k;
    i == 0 ? guide.moveTo(x, y) : guide.lineTo(x, y);
  }
  canvas.drawPath(
    guide,
    ui.Paint()
      ..style = ui.PaintingStyle.stroke
      ..strokeWidth = 2 * k
      ..color = const ui.Color(0xFFCBD5E1),
  );
  final trace = ui.Path();
  for (var i = 0; i < points.length; i++) {
    final x = points[i].x * k;
    final y = points[i].y * k;
    i == 0 ? trace.moveTo(x, y) : trace.lineTo(x, y);
  }
  canvas.drawPath(
    trace,
    ui.Paint()
      ..style = ui.PaintingStyle.stroke
      ..strokeWidth = 2 * k
      ..strokeJoin = ui.StrokeJoin.round
      ..color = const ui.Color(0xFF1D4ED8),
  );
}

/// Gambar kecil PNG (data URI) dari lukisan [paint]; kosong bila gagal. Latar slate seperti di web.
Future<String> paintToPngDataUri(
  void Function(ui.Canvas canvas, ui.Size size) paint, {
  int size = 112,
}) async {
  try {
    final recorder = ui.PictureRecorder();
    final canvas = ui.Canvas(recorder);
    final box = ui.Size(size.toDouble(), size.toDouble());
    canvas.drawRect(
      ui.Offset.zero & box,
      ui.Paint()..color = const ui.Color(0xFF1E293B),
    );
    paint(canvas, box);
    final image = await recorder.endRecording().toImage(size, size);
    final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
    if (bytes == null) return '';
    return 'data:image/png;base64,${base64Encode(bytes.buffer.asUint8List())}';
  } catch (_) {
    return '';
  }
}

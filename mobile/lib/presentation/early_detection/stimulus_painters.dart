import 'dart:math' as math;
import 'dart:ui' as ui;

/// Simbol uji ketajaman; dipakai layar tes dan gambar kecil lembar jawaban.
/// [direction]: `up` | `right` | `down` | `left`.
void paintTumblingE(
  ui.Canvas canvas,
  ui.Size size,
  String direction,
  ui.Color color,
) {
  final cell = size.shortestSide / 5;
  final paint = ui.Paint()..color = color;
  canvas.save();
  final angle = switch (direction) {
    'up' => 3 * math.pi / 2,
    'right' => 0.0,
    'down' => math.pi / 2,
    'left' => math.pi,
    _ => 0.0,
  };
  canvas.translate(size.width / 2, size.height / 2);
  canvas.rotate(angle);
  canvas.translate(-size.width / 2, -size.height / 2);
  canvas.drawRect(ui.Rect.fromLTWH(0, 0, cell, size.height), paint);
  for (final row in const [0, 2, 4]) {
    canvas.drawRect(ui.Rect.fromLTWH(0, row * cell, size.width, cell), paint);
  }
  canvas.restore();
}

void paintLandoltC(
  ui.Canvas canvas,
  ui.Size size,
  String direction,
  ui.Color color,
) {
  final stroke = size.shortestSide / 5;
  final radius = (size.shortestSide - stroke) / 2;
  if (radius <= 0) return;
  final gapAngle = 2 * math.asin(((stroke / 2) / radius).clamp(0.0, 1.0));
  final centerAngle = switch (direction) {
    'right' => 0.0,
    'down' => math.pi / 2,
    'left' => math.pi,
    'up' => 3 * math.pi / 2,
    _ => 0.0,
  };
  final paint = ui.Paint()
    ..color = color
    ..style = ui.PaintingStyle.stroke
    ..strokeWidth = stroke
    ..strokeCap = ui.StrokeCap.butt;
  canvas.drawArc(
    ui.Rect.fromCircle(
      center: ui.Offset(size.width / 2, size.height / 2),
      radius: radius,
    ),
    centerAngle + gapAngle,
    2 * math.pi - 2 * gapAngle,
    false,
    paint,
  );
}

void _whiteBackground(ui.Canvas canvas, ui.Size size) => canvas.drawRect(
  ui.Offset.zero & size,
  ui.Paint()..color = const ui.Color(0xFFFFFFFF),
);

/// Gambar kecil simbol ketajaman di atas putih, menghadap [direction].
void paintOptotypeThumbnail(
  ui.Canvas canvas,
  ui.Size size,
  String optotype,
  String direction,
) {
  _whiteBackground(canvas, size);
  const ink = ui.Color(0xFF0F172A);
  final inner = ui.Size(size.width * 0.7, size.height * 0.7);
  canvas.save();
  canvas.translate(size.width * 0.15, size.height * 0.15);
  optotype == 'landolt_c'
      ? paintLandoltC(canvas, inner, direction, ink)
      : paintTumblingE(canvas, inner, direction, ink);
  canvas.restore();
}

/// Satu huruf abu-abu [gray] (0–255) di atas putih, sesuai tingkat kontras yang ditampilkan.
void paintLetterThumbnail(
  ui.Canvas canvas,
  ui.Size size,
  String letter,
  int gray,
) {
  _whiteBackground(canvas, size);
  final g = gray.clamp(0, 255);
  final builder =
      ui.ParagraphBuilder(ui.ParagraphStyle(textAlign: ui.TextAlign.center))
        ..pushStyle(
          ui.TextStyle(
            color: ui.Color.fromARGB(255, g, g, g),
            fontSize: size.height * 0.8,
            fontWeight: ui.FontWeight.w800,
          ),
        )
        ..addText(letter);
  final paragraph = builder.build()
    ..layout(ui.ParagraphConstraints(width: size.width));
  canvas.drawParagraph(
    paragraph,
    ui.Offset(0, (size.height - paragraph.height) / 2),
  );
}

void _text(
  ui.Canvas canvas,
  String text,
  ui.Offset at,
  double fontSize,
  ui.Color color, {
  ui.FontWeight weight = ui.FontWeight.w500,
  bool center = true,
  double? width,
}) {
  final builder =
      ui.ParagraphBuilder(
          ui.ParagraphStyle(
            textAlign: center ? ui.TextAlign.center : ui.TextAlign.left,
          ),
        )
        ..pushStyle(
          ui.TextStyle(color: color, fontSize: fontSize, fontWeight: weight),
        )
        ..addText(text);
  final p = builder.build()
    ..layout(ui.ParagraphConstraints(width: width ?? 60));
  canvas.drawParagraph(
    p,
    center ? ui.Offset(at.dx - p.width / 2, at.dy - p.height / 2) : at,
  );
}

/// Piringan astigmatisme: garis jam 1–12; jam yang dipilih pasien ditandai merah. Sama dengan web.
void paintAstigmatismDial(
  ui.Canvas canvas,
  ui.Size size,
  List<int> markedHours,
) {
  _whiteBackground(canvas, size);
  final k = size.width / 240;
  for (var h = 1; h <= 12; h++) {
    final a = (h * 30 - 90) * math.pi / 180;
    final on = markedHours.contains(h);
    final color = on ? const ui.Color(0xFFE11D48) : const ui.Color(0xFF061D2B);
    canvas.drawLine(
      ui.Offset((120 + math.cos(a) * 20) * k, (120 + math.sin(a) * 20) * k),
      ui.Offset((120 + math.cos(a) * 96) * k, (120 + math.sin(a) * 96) * k),
      ui.Paint()
        ..color = color
        ..strokeWidth = (on ? 4 : 2.4) * k
        ..strokeCap = ui.StrokeCap.round,
    );
    _text(
      canvas,
      '$h',
      ui.Offset((120 + math.cos(a) * 109) * k, (120 + math.sin(a) * 109) * k),
      11 * k,
      on ? const ui.Color(0xFFE11D48) : const ui.Color(0xFF4D6977),
    );
  }
  canvas.drawCircle(
    ui.Offset(120 * k, 120 * k),
    4 * k,
    ui.Paint()..color = const ui.Color(0xFF07394C),
  );
}

/// Tampilan tes merah-hijau: susunan awal (atas) dan setelah ditukar (bawah), huruf E di tiap sisi.
void paintDuochromeDisplay(ui.Canvas canvas, ui.Size size) {
  const red = ui.Color(0xFFDC2626);
  const green = ui.Color(0xFF15803D);
  final k = size.width / 100;
  for (var row = 0; row < 2; row++) {
    final y = row * 50 * k;
    canvas.drawRect(
      ui.Rect.fromLTWH(0, y, 50 * k, 50 * k),
      ui.Paint()..color = row == 0 ? red : green,
    );
    canvas.drawRect(
      ui.Rect.fromLTWH(50 * k, y, 50 * k, 50 * k),
      ui.Paint()..color = row == 0 ? green : red,
    );
    _text(
      canvas,
      'E',
      ui.Offset(25 * k, y + 25 * k),
      26 * k,
      const ui.Color(0xFF000000),
      weight: ui.FontWeight.w800,
    );
    _text(
      canvas,
      'E',
      ui.Offset(75 * k, y + 25 * k),
      26 * k,
      const ui.Color(0xFF000000),
      weight: ui.FontWeight.w800,
    );
  }
}

List<String> _wrapWords(String text, int max) {
  final out = <String>[];
  var line = '';
  for (final w in text.split(RegExp(r'\s+')).where((w) => w.isNotEmpty)) {
    if (line.isNotEmpty && '$line $w'.length > max) {
      out.add(line);
      line = w;
    } else {
      line = line.isEmpty ? w : '$line $w';
    }
  }
  if (line.isNotEmpty) out.add(line);
  return out;
}

/// Kalimat uji baca dekat pada ukuran relatif sesuai level J. Sama dengan web.
void paintJaegerText(
  ui.Canvas canvas,
  ui.Size size,
  String sentence,
  int level,
) {
  _whiteBackground(canvas, size);
  final k = size.width / 100;
  final font = 5 + level * 0.9;
  final lines = _wrapWords(
    sentence,
    math.max(8, (100 / (font * 0.55)).floor()),
  );
  for (var i = 0; i < lines.length; i++) {
    _text(
      canvas,
      lines[i],
      ui.Offset(4 * k, (4 + i * font * 1.25) * k),
      font * k,
      const ui.Color(0xFF0F172A),
      center: false,
      width: 100 * k,
    );
  }
}

/// Peta luas pandangan satu mata: tiap kuadran diwarnai menurut kilat yang terlihat (hijau) atau terlewat (merah), titik tengah = fiksasi.
/// [trials]: pasangan (nama kuadran camelCase, terlihat?).
void paintFieldMap(
  ui.Canvas canvas,
  ui.Size size,
  List<({String quadrant, bool seen})> trials,
) {
  final k = size.width / 100;
  const cells = [
    ('upperLeft', 0.0, 0.0),
    ('upperRight', 50.0, 0.0),
    ('lowerLeft', 0.0, 50.0),
    ('lowerRight', 50.0, 50.0),
  ];
  for (final (key, x, y) in cells) {
    final shown = [
      for (final t in trials)
        if (t.quadrant == key) t,
    ];
    final seen = shown.where((t) => t.seen).length;
    final fill = shown.isEmpty
        ? const ui.Color(0xFFE2E8F0)
        : seen == shown.length
        ? const ui.Color(0xFF86EFAC)
        : seen == 0
        ? const ui.Color(0xFFFCA5A5)
        : const ui.Color(0xFFFDE047);
    final rect = ui.Rect.fromLTWH(x * k, y * k, 50 * k, 50 * k);
    canvas.drawRect(rect, ui.Paint()..color = fill);
    canvas.drawRect(
      rect,
      ui.Paint()
        ..style = ui.PaintingStyle.stroke
        ..strokeWidth = 0.6 * k
        ..color = const ui.Color(0xFF334155),
    );
    _text(
      canvas,
      '$seen/${shown.length}',
      ui.Offset((x + 25) * k, (y + 25) * k),
      12 * k,
      const ui.Color(0xFF0F172A),
      weight: ui.FontWeight.w700,
    );
  }
  canvas.drawCircle(
    ui.Offset(50 * k, 50 * k),
    3 * k,
    ui.Paint()..color = const ui.Color(0xFF0F172A),
  );
}

/// Satu kata Stroop berwarna tinta [ink] di atas putih, persis yang dilihat pasien.
void paintStroopWord(
  ui.Canvas canvas,
  ui.Size size,
  String word,
  ui.Color ink,
) {
  _whiteBackground(canvas, size);
  final k = size.width / 100;
  _text(
    canvas,
    word,
    ui.Offset(50 * k, 50 * k),
    (word.length > 5 ? 24 : 30) * k,
    ink,
    weight: ui.FontWeight.w800,
    width: 100 * k,
  );
}

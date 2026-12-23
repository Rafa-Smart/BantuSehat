// Deterministic pseudo-isochromatic plate generator (own implementation, NOT Ishihara).
// Supports legacy 8-plate session and extended 12-plate multi-axis (Protan/Deutan/Tritan + 2 Controls).
// Screening aid only: non-diagnostic and display-dependent.

import 'dart:math';

class PlateDot {
  final double x;
  final double y;
  final double r;
  final int rgb;
  const PlateDot(this.x, this.y, this.r, this.rgb);
}

enum PlateKind { control, redGreen, protan, deutan, tritan }

class ColorPlate {
  final int digit;
  final PlateKind kind;
  final List<PlateDot> dots;
  const ColorPlate(this.digit, this.kind, this.dots);
}

class ColorScreeningScore {
  final int testCorrect;
  final int testTotal;
  final bool controlPassed;
  final int controlCorrect;
  final int controlTotal;
  final int protanCorrect;
  final int protanTotal;
  final int deutanCorrect;
  final int deutanTotal;
  final int tritanCorrect;
  final int tritanTotal;
  final String outcome; // invalid_control | no_indication | possible_indication

  const ColorScreeningScore({
    required this.testCorrect,
    required this.testTotal,
    required this.controlPassed,
    this.controlCorrect = 1,
    this.controlTotal = 1,
    this.protanCorrect = 0,
    this.protanTotal = 0,
    this.deutanCorrect = 0,
    this.deutanTotal = 0,
    this.tritanCorrect = 0,
    this.tritanTotal = 0,
    required this.outcome,
  });

  int get platesTotal => testTotal + controlTotal;
  int get platesCorrect => testCorrect + controlCorrect;
}

const _segmentsByDigit = <int, String>{
  0: 'abcdef',
  2: 'abged',
  3: 'abgcd',
  4: 'fgbc',
  5: 'afgcd',
  6: 'afgedc',
  7: 'abc',
  8: 'abcdefg',
  9: 'abcdfg',
};

const supportedDigits = [2, 3, 4, 5, 6, 7, 8, 9];
const _halfWidth = 0.34;
const _halfHeight = 0.52;
const _thick = 0.1;

// Screen coordinate convention: -Y is top, +Y is bottom, -X is left, +X is right.
// Matches Flutter Canvas (c.dy + d.y * radius) and Web SVG viewBox="-1 -1 2 2".
bool _inSegment(String seg, double x, double y) {
  switch (seg) {
    case 'a': // Top horizontal bar
      return (y + _halfHeight).abs() <= _thick &&
          x.abs() <= _halfWidth + _thick;
    case 'g': // Middle horizontal bar
      return y.abs() <= _thick && x.abs() <= _halfWidth + _thick;
    case 'd': // Bottom horizontal bar
      return (y - _halfHeight).abs() <= _thick &&
          x.abs() <= _halfWidth + _thick;
    case 'b': // Top-right vertical bar
      return (x - _halfWidth).abs() <= _thick &&
          y <= _thick &&
          y >= -_halfHeight - _thick;
    case 'c': // Bottom-right vertical bar
      return (x - _halfWidth).abs() <= _thick &&
          y >= -_thick &&
          y <= _halfHeight + _thick;
    case 'f': // Top-left vertical bar
      return (x + _halfWidth).abs() <= _thick &&
          y <= _thick &&
          y >= -_halfHeight - _thick;
    case 'e': // Bottom-left vertical bar
      return (x + _halfWidth).abs() <= _thick &&
          y >= -_thick &&
          y <= _halfHeight + _thick;
  }
  return false;
}

bool digitContains(int digit, double x, double y) {
  final segs = _segmentsByDigit[digit];
  if (segs == null) return false;
  for (final s in segs.split('')) {
    if (_inSegment(s, x, y)) return true;
  }
  return false;
}

const _controlFigure = [0x1E4696, 0x2858A8, 0x163C82, 0x3264B4];
const _controlBackground = [0xE6C882, 0xEBD296, 0xDCBE78, 0xF0D7A0];
// Red-green / Deutan confusion pairs (greens/olives vs warm oranges/reds)
const _deutanFigure = [0x8CA03C, 0x789646, 0xA5AA50, 0x648C3C, 0x94A244];
const _deutanBackground = [0xD26E46, 0xBE7850, 0xE18C5A, 0xC85F3C, 0xD7855A];
// Protan confusion pairs (muted crimson/rose vs teal-gray/olive)
const _protanFigure = [0xFF8693, 0xFF7A8C, 0xFFA2A5, 0xFF7383, 0xFF939C];
const _protanBackground = [0x6C8B7B, 0x7A937F, 0x638174, 0x839785, 0x70877A];
// Tritan confusion pairs (blue-violet vs yellow-green)
const _tritanFigure = [0xA8BAFF, 0x91A9FF, 0xC0CDFF, 0x849AFF, 0xB4C4FF];
const _tritanBackground = [0xA7B25B, 0xB5BD68, 0x9BA753, 0xBFC572, 0xA1AC57];

int _scaleRgb(int rgb, double k) {
  int c(int v) => (v * k).round().clamp(0, 255);
  return (c((rgb >> 16) & 0xFF) << 16) |
      (c((rgb >> 8) & 0xFF) << 8) |
      c(rgb & 0xFF);
}

ColorPlate generateColorPlate(int digit, PlateKind kind, int seed) {
  final rnd = Random(seed);
  final List<int> fig;
  final List<int> bg;
  switch (kind) {
    case PlateKind.control:
      fig = _controlFigure;
      bg = _controlBackground;
    case PlateKind.protan:
      fig = _protanFigure;
      bg = _protanBackground;
    case PlateKind.tritan:
      fig = _tritanFigure;
      bg = _tritanBackground;
    case PlateKind.redGreen:
    case PlateKind.deutan:
      fig = _deutanFigure;
      bg = _deutanBackground;
  }

  final dots = <PlateDot>[];
  // A dot can overlap only dots in its own or adjacent grid cells. The cell
  // width exceeds the largest possible sum of radii plus the gap (0.134).
  const cellWidth = 0.14;
  final cells = <int, List<PlateDot>>{};

  for (var attempt = 0; attempt < 7000; attempt++) {
    final r = 0.028 + rnd.nextDouble() * 0.036;
    final angle = rnd.nextDouble() * 2 * pi;
    final dist = sqrt(rnd.nextDouble()) * (1 - r - 0.01);
    final x = cos(angle) * dist;
    final y = sin(angle) * dist;

    final cellX = ((x + 1.0) / cellWidth).floor();
    final cellY = ((y + 1.0) / cellWidth).floor();
    var ok = true;
    for (var dxCell = -1; dxCell <= 1 && ok; dxCell++) {
      for (var dyCell = -1; dyCell <= 1 && ok; dyCell++) {
        final key = ((cellX + dxCell + 2) << 5) | (cellY + dyCell + 2);
        final bucket = cells[key];
        if (bucket == null) continue;
        for (final d in bucket) {
          final dx = d.x - x;
          final dy = d.y - y;
          final min = d.r + r + 0.006;
          if (dx * dx + dy * dy < min * min) {
            ok = false;
            break;
          }
        }
      }
    }
    if (!ok) continue;

    final inside = digitContains(digit, x, y);
    final palette = inside ? fig : bg;
    final base = palette[rnd.nextInt(palette.length)];
    // Random luminance jitter removes brightness as a cue in test plates.
    final k = kind == PlateKind.control
        ? 0.95 + rnd.nextDouble() * 0.1
        : 0.8 + rnd.nextDouble() * 0.4;
    final dot = PlateDot(x, y, r, _scaleRgb(base, k));
    dots.add(dot);
    final key = ((cellX + 2) << 5) | (cellY + 2);
    (cells[key] ??= <PlateDot>[]).add(dot);
  }
  return ColorPlate(digit, kind, dots);
}

/// Legacy 8-plate session (1 control + 7 red-green plates, all distinct digits).
List<ColorPlate> buildColorSession(int seed) {
  final rnd = Random(seed);
  final digits = [...supportedDigits]..shuffle(rnd);
  final plates = <ColorPlate>[
    generateColorPlate(digits.first, PlateKind.control, seed + 1),
  ];
  for (var i = 1; i < digits.length; i++) {
    plates.add(generateColorPlate(digits[i], PlateKind.redGreen, seed + 1 + i));
  }
  return plates;
}

/// Extended 12-plate multi-axis session: 2 Controls (#1 & #7), 4 Protan, 4 Deutan, 2 Tritan.
List<ColorPlate> buildExtendedColorSession(int seed) {
  final rnd = Random(seed);
  int pickDigit(int idx) =>
      supportedDigits[(idx + rnd.nextInt(supportedDigits.length)) %
          supportedDigits.length];
  final d1 = [...supportedDigits]..shuffle(rnd);
  final d2 = [...supportedDigits]..shuffle(rnd);
  final kinds = <PlateKind>[
    PlateKind.control,
    PlateKind.protan,
    PlateKind.deutan,
    PlateKind.protan,
    PlateKind.tritan,
    PlateKind.deutan,
    PlateKind.control,
    PlateKind.deutan,
    PlateKind.protan,
    PlateKind.tritan,
    PlateKind.deutan,
    PlateKind.protan,
  ];
  final plates = <ColorPlate>[];
  for (var i = 0; i < kinds.length; i++) {
    final digit = i < d1.length
        ? d1[i]
        : (i - d1.length < d2.length ? d2[i - d1.length] : pickDigit(i));
    plates.add(generateColorPlate(digit, kinds[i], seed + 17 + i * 31));
  }
  return plates;
}

/// Generates 4 distinct digit choices (from supportedDigits) containing [targetDigit].
List<int> buildColorDigitChoices(int targetDigit, int seed) {
  final rnd = Random(seed);
  final distractors = supportedDigits.where((d) => d != targetDigit).toList()
    ..shuffle(rnd);
  return <int>[targetDigit, ...distractors.take(3)]..shuffle(rnd);
}

/// Scores both legacy 8-plate and extended 12-plate color sessions cleanly.
ColorScreeningScore scoreColorSession(
  List<ColorPlate> plates,
  List<int?> answers,
) {
  assert(plates.length == answers.length && plates.isNotEmpty);
  var controlTotal = 0;
  var controlCorrect = 0;
  var testTotal = 0;
  var testCorrect = 0;
  var protanTotal = 0;
  var protanCorrect = 0;
  var deutanTotal = 0;
  var deutanCorrect = 0;
  var tritanTotal = 0;
  var tritanCorrect = 0;

  for (var i = 0; i < plates.length; i++) {
    final plate = plates[i];
    final ok = answers[i] == plate.digit;
    if (plate.kind == PlateKind.control) {
      controlTotal++;
      if (ok) controlCorrect++;
    } else {
      testTotal++;
      if (ok) testCorrect++;
      if (plate.kind == PlateKind.protan) {
        protanTotal++;
        if (ok) protanCorrect++;
      } else if (plate.kind == PlateKind.deutan ||
          plate.kind == PlateKind.redGreen) {
        deutanTotal++;
        if (ok) deutanCorrect++;
      } else if (plate.kind == PlateKind.tritan) {
        tritanTotal++;
        if (ok) tritanCorrect++;
      }
    }
  }

  final controlPassed = controlTotal > 0 && controlCorrect == controlTotal;
  final String outcome;
  if (!controlPassed) {
    outcome = 'invalid_control';
  } else if (testCorrect >= testTotal - 1) {
    outcome = 'no_indication';
  } else {
    outcome = 'possible_indication';
  }
  return ColorScreeningScore(
    testCorrect: testCorrect,
    testTotal: testTotal,
    controlPassed: controlPassed,
    controlCorrect: controlCorrect,
    controlTotal: controlTotal,
    protanCorrect: protanCorrect,
    protanTotal: protanTotal,
    deutanCorrect: deutanCorrect,
    deutanTotal: deutanTotal,
    tritanCorrect: tritanCorrect,
    tritanTotal: tritanTotal,
    outcome: outcome,
  );
}

import 'dart:math';

/// Deterministic pseudo-isochromatic plate generator (own implementation, NOT Ishihara).
/// Screening aid only: thresholds are heuristic and not clinically validated.

class PlateDot {
  final double x;
  final double y;
  final double r;
  final int rgb;
  const PlateDot(this.x, this.y, this.r, this.rgb);
}

enum PlateKind { control, redGreen }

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
  final String outcome; // invalid_control | no_indication | possible_indication

  const ColorScreeningScore({
    required this.testCorrect,
    required this.testTotal,
    required this.controlPassed,
    required this.outcome,
  });

  int get platesTotal => testTotal + 1;
  int get platesCorrect => testCorrect + (controlPassed ? 1 : 0);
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

bool _inSegment(String seg, double x, double y) {
  switch (seg) {
    case 'a':
      return (y - _halfHeight).abs() <= _thick && x.abs() <= _halfWidth + _thick;
    case 'g':
      return y.abs() <= _thick && x.abs() <= _halfWidth + _thick;
    case 'd':
      return (y + _halfHeight).abs() <= _thick && x.abs() <= _halfWidth + _thick;
    case 'b':
      return (x - _halfWidth).abs() <= _thick && y >= -_thick && y <= _halfHeight + _thick;
    case 'c':
      return (x - _halfWidth).abs() <= _thick && y <= _thick && y >= -_halfHeight - _thick;
    case 'f':
      return (x + _halfWidth).abs() <= _thick && y >= -_thick && y <= _halfHeight + _thick;
    case 'e':
      return (x + _halfWidth).abs() <= _thick && y <= _thick && y >= -_halfHeight - _thick;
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
// Red-green confusion pairs: figure greens/olives vs background reds/oranges.
const _testFigure = [0x8CA03C, 0x789646, 0xA5AA50, 0x648C3C, 0x94A244];
const _testBackground = [0xD26E46, 0xBE7850, 0xE18C5A, 0xC85F3C, 0xD7855A];

int _scaleRgb(int rgb, double k) {
  int c(int v) => (v * k).round().clamp(0, 255);
  return (c((rgb >> 16) & 0xFF) << 16) | (c((rgb >> 8) & 0xFF) << 8) | c(rgb & 0xFF);
}

ColorPlate generateColorPlate(int digit, PlateKind kind, int seed) {
  final rnd = Random(seed);
  final fig = kind == PlateKind.control ? _controlFigure : _testFigure;
  final bg = kind == PlateKind.control ? _controlBackground : _testBackground;
  final dots = <PlateDot>[];
  for (var attempt = 0; attempt < 7000; attempt++) {
    final r = 0.028 + rnd.nextDouble() * 0.036;
    final angle = rnd.nextDouble() * 2 * pi;
    final dist = sqrt(rnd.nextDouble()) * (1 - r - 0.01);
    final x = cos(angle) * dist;
    final y = sin(angle) * dist;
    var ok = true;
    for (final d in dots) {
      final dx = d.x - x;
      final dy = d.y - y;
      final min = d.r + r + 0.006;
      if (dx * dx + dy * dy < min * min) {
        ok = false;
        break;
      }
    }
    if (!ok) continue;
    final inside = digitContains(digit, x, y);
    final palette = inside ? fig : bg;
    final base = palette[rnd.nextInt(palette.length)];
    // Random luminance jitter removes brightness as a cue in red-green plates.
    final k = kind == PlateKind.redGreen ? 0.8 + rnd.nextDouble() * 0.4 : 0.95 + rnd.nextDouble() * 0.1;
    dots.add(PlateDot(x, y, r, _scaleRgb(base, k)));
  }
  return ColorPlate(digit, kind, dots);
}

/// Control plate first, then 7 distinct red-green test plates (all 8 digits distinct).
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

/// answers[i] is the digit chosen for plate i, or null for "cannot see".
ColorScreeningScore scoreColorSession(List<ColorPlate> plates, List<int?> answers) {
  assert(plates.length == answers.length && plates.isNotEmpty);
  final controlPassed = answers.first == plates.first.digit;
  var correct = 0;
  for (var i = 1; i < plates.length; i++) {
    if (answers[i] == plates[i].digit) correct++;
  }
  final total = plates.length - 1;
  final String outcome;
  if (!controlPassed) {
    outcome = 'invalid_control';
  } else if (correct >= total - 1) {
    outcome = 'no_indication';
  } else {
    outcome = 'possible_indication';
  }
  return ColorScreeningScore(
    testCorrect: correct,
    testTotal: total,
    controlPassed: controlPassed,
    outcome: outcome,
  );
}

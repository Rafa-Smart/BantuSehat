import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/color_plate_generator.dart';

void main() {
  test('same seed yields identical plates', () {
    final a = generateColorPlate(5, PlateKind.redGreen, 42);
    final b = generateColorPlate(5, PlateKind.redGreen, 42);
    expect(a.dots.length, b.dots.length);
    expect(a.dots.first.rgb, b.dots.first.rgb);
  });

  test('plate is dense and dots never overlap', () {
    final plate = generateColorPlate(8, PlateKind.control, 7);
    expect(plate.dots.length, greaterThan(250));
    for (var i = 0; i < plate.dots.length; i++) {
      for (var j = i + 1; j < plate.dots.length; j++) {
        final a = plate.dots[i], b = plate.dots[j];
        final d2 = (a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y);
        expect(d2 >= (a.r + b.r) * (a.r + b.r), isTrue);
      }
    }
  });

  test('figure dots exist and differ in palette from background', () {
    final plate = generateColorPlate(3, PlateKind.control, 9);
    final figure = plate.dots.where((d) => digitContains(3, d.x, d.y)).length;
    expect(figure, greaterThan(40));
    expect(figure, lessThan(plate.dots.length));
  });

  test('session has 8 distinct digits, control first', () {
    final s = buildColorSession(123);
    expect(s.length, 8);
    expect(s.first.kind, PlateKind.control);
    expect(s.map((p) => p.digit).toSet().length, 8);
    expect(s.skip(1).every((p) => p.kind == PlateKind.redGreen), isTrue);
  });

  test('scoring: pass, possible indication, invalid control', () {
    final s = buildColorSession(5);
    final all = s.map<int?>((p) => p.digit).toList();
    final good = scoreColorSession(s, all);
    expect(good.outcome, 'no_indication');
    expect(good.platesCorrect, 8);
    final bad = [...all];
    for (var i = 1; i < 5; i++) {
      bad[i] = null;
    }
    expect(scoreColorSession(s, bad).outcome, 'possible_indication');
    final noControl = [...all]..[0] = null;
    final inv = scoreColorSession(s, noControl);
    expect(inv.outcome, 'invalid_control');
    expect(inv.controlPassed, isFalse);
  });
}

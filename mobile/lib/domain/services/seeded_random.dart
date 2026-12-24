import 'dart:math' as math;

/// RNG ber-seed Mulberry32, port bit-per-bit `createMulberry32` di web
/// (mis. `web/src/domain/services/color-plate-generator.ts`).
///
/// Dipakai agar stimulus tes (pelat warna, urutan nada, kata, dll.) yang dibuat
/// dari seed yang sama identik di web dan Flutter. `nextInt(n)` =
/// `Math.floor(rnd() * n)`, sehingga `List.shuffle` Dart (Fisher–Yates dari
/// belakang) menghasilkan urutan yang sama dengan `shuffleNumbers` web.
class Mulberry32 implements math.Random {
  Mulberry32(int seed) : _state = seed & _mask32;

  static const _mask32 = 0xFFFFFFFF;
  int _state;

  /// `Math.imul` tanpa bergantung pada overflow 64-bit.
  static int _imul(int a, int b) {
    final aHi = (a >> 16) & 0xFFFF;
    final aLo = a & 0xFFFF;
    final bits = b & _mask32;
    return (aLo * bits + (((aHi * bits) & 0xFFFF) << 16)) & _mask32;
  }

  /// Bilangan [0, 1), sama persis dengan `rnd()` di web.
  @override
  double nextDouble() {
    _state = (_state + 0x6D2B79F5) & _mask32;
    var t = _imul(_state ^ (_state >> 15), 1 | _state);
    t = ((t + _imul(t ^ (t >> 7), 61 | t)) & _mask32) ^ t;
    return ((t ^ (t >> 14)) & _mask32) / 4294967296;
  }

  @override
  int nextInt(int max) {
    if (max <= 0) throw RangeError.range(max, 1, null, 'max');
    return (nextDouble() * max).floor();
  }

  /// Sama dengan `rnd() < 0.5` di web.
  @override
  bool nextBool() => nextDouble() < 0.5;
}

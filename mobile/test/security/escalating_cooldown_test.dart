import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/security/escalating_cooldown.dart';

CooldownState _fill(int now) {
  var state = const CooldownState();
  for (var i = 0; i < 5; i++) {
    state = registerAttempt(state, now).state;
  }
  return state;
}

void main() {
  test('percobaan wajar lolos, spam dikunci 30 detik', () {
    final locked = registerAttempt(_fill(1000), 2000);
    expect(locked.allowed, isFalse);
    expect(locked.remaining, const Duration(seconds: 30));
  });

  test('klik saat terkunci menaikkan kunci ke 60 lalu 90 detik', () {
    var state = registerAttempt(_fill(1000), 2000).state;
    late CooldownResult r;
    for (var i = 0; i < 3; i++) {
      r = registerAttempt(state, 3000);
      state = r.state;
    }
    expect(r.remaining, const Duration(seconds: 60));
    for (var i = 0; i < 3; i++) {
      r = registerAttempt(state, 4000);
      state = r.state;
    }
    expect(r.remaining, const Duration(seconds: 90));
  });

  test(
    'terbuka setelah kunci habis, pulih setelah lama, dan dibatasi maksimum',
    () {
      final state = registerAttempt(_fill(1000), 2000).state;
      expect(registerAttempt(state, 32001).allowed, isTrue);
      final later = registerAttempt(state, 1000 + 11 * 60 * 1000);
      expect(later.allowed, isTrue);
      expect(later.state.level, 0);
      expect(
        lockDuration(99, CooldownPolicy.auth),
        CooldownPolicy.auth.maxLock,
      );
    },
  );

  test('format waktu bahasa Indonesia', () {
    expect(formatWait(const Duration(seconds: 30)), '30 detik');
    expect(formatWait(const Duration(seconds: 90)), '1 menit 30 detik');
    expect(formatWait(const Duration(seconds: 120)), '2 menit');
  });
}

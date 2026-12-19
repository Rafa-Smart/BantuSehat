import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/utils/action_throttle.dart';

void main() {
  test('aksi pertama diterima, spam dalam jendela ditolak', () {
    final throttle = ActionThrottle();
    final t0 = DateTime(2026, 12, 19, 10);

    expect(throttle.tryAcquire(t0), isTrue);
    expect(throttle.tryAcquire(t0.add(const Duration(milliseconds: 200))), isFalse);
    expect(throttle.tryAcquire(t0.add(const Duration(milliseconds: 900))), isFalse);
  });

  test('aksi sah setelah jendela berlalu, tidak terblokir selamanya', () {
    final throttle = ActionThrottle();
    final t0 = DateTime(2026, 12, 19, 10);

    expect(throttle.tryAcquire(t0), isTrue);
    expect(throttle.tryAcquire(t0.add(const Duration(milliseconds: 1500))), isTrue);
  });
}

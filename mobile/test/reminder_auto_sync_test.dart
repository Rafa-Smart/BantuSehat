import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/app/reminder_auto_sync.dart';

void main() {
  test('trigger dibatasi jeda minimum dan tetap jalan setelahnya', () async {
    var calls = 0;
    var clock = DateTime(2026, 1, 1, 8);
    final sync = ReminderAutoSync(
      sync: () async => calls++,
      now: () => clock,
    );
    await sync.trigger();
    await sync.trigger();
    expect(calls, 1);
    clock = clock.add(const Duration(seconds: 50));
    await sync.trigger();
    expect(calls, 2);
  });

  test('galat sinkron tidak melempar dan percobaan berikutnya tetap ada', () async {
    var calls = 0;
    var clock = DateTime(2026, 1, 1, 8);
    final sync = ReminderAutoSync(
      sync: () async {
        calls++;
        throw StateError('offline');
      },
      now: () => clock,
    );
    await sync.trigger();
    clock = clock.add(const Duration(minutes: 2));
    await sync.trigger();
    expect(calls, 2);
  });
}

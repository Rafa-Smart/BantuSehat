import 'dart:async';

import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/presentation/controllers/chat_step_pacer.dart';

ChatThinkingStepEntity step(String id, String status) =>
    ChatThinkingStepEntity(id: id, label: id, status: status);

void main() {
  testWidgets('menahan langkah berikutnya sampai langkah sekarang terlihat', (
    tester,
  ) async {
    final seen = <List<String>>[];
    final pacer = ChatStepPacer(
      (steps) => seen.add(steps.map((s) => '${s.id}:${s.status}').toList()),
      activeFor: const Duration(milliseconds: 500),
      doneFor: const Duration(milliseconds: 200),
    );
    pacer
      ..push(step('a', 'active'))
      ..push(step('a', 'done'))
      ..push(step('b', 'active'));
    expect(seen.last, ['a:active']);
    await tester.pump(const Duration(milliseconds: 500));
    expect(seen.last, ['a:done']);
    await tester.pump(const Duration(milliseconds: 200));
    expect(seen.last, ['a:done', 'b:active']);
    pacer.cancel();
  });

  testWidgets('drain selesai setelah semua langkah tampil', (tester) async {
    final pacer = ChatStepPacer(
      (_) {},
      activeFor: const Duration(milliseconds: 100),
      doneFor: const Duration(milliseconds: 50),
    )..push(step('a', 'active'));
    var finished = false;
    unawaited(pacer.drain().then((_) => finished = true));
    expect(pacer.isBusy, isTrue);
    await tester.pump(const Duration(milliseconds: 300));
    expect(finished, isTrue);
    expect(pacer.isBusy, isFalse);
  });

  test('durasi nol menampilkan langsung tanpa antrean', () {
    final counts = <int>[];
    final pacer =
        ChatStepPacer(
            (steps) => counts.add(steps.length),
            activeFor: Duration.zero,
            doneFor: Duration.zero,
          )
          ..push(step('a', 'active'))
          ..push(step('b', 'active'));
    expect(counts, [1, 2]);
    expect(pacer.isBusy, isFalse);
  });
}

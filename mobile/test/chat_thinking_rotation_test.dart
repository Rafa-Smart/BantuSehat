import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/chat_entity.dart';
import 'package:healty_mobile/presentation/widgets/chat_thinking_steps_widget.dart';

Widget _host(Widget child) => MaterialApp(home: Scaffold(body: child));

void main() {
  testWidgets('status berpikir berganti kalimat dan tanpa kartu', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(const ChatThinkingStepsWidget(isStreaming: true, steps: [])),
    );
    expect(find.text('Berpikir…'), findsOneWidget);
    // Tanpa kartu/dekorasi berbingkai.
    expect(
      find.byType(DecoratedBox).evaluate().where((e) {
        final d = (e.widget as DecoratedBox).decoration;
        return d is BoxDecoration && d.border is Border && d.color != null;
      }),
      isEmpty,
    );

    await tester.pump(const Duration(milliseconds: 2300));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Membaca keluhan Anda…'), findsOneWidget);
  });

  testWidgets('langkah aktif dari server menggantikan kalimat bergantian', (
    tester,
  ) async {
    await tester.pumpWidget(
      _host(
        const ChatThinkingStepsWidget(
          isStreaming: true,
          steps: [
            ChatThinkingStepEntity(
              id: 'k',
              label: 'Mencari rujukan klinis',
              status: 'active',
            ),
          ],
        ),
      ),
    );
    expect(find.text('Mencari rujukan klinis'), findsOneWidget);
    await tester.pump(const Duration(milliseconds: 2300));
    await tester.pump(const Duration(milliseconds: 500));
    expect(find.text('Mencari rujukan klinis'), findsOneWidget);
  });
}

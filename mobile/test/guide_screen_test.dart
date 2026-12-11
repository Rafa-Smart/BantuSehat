import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/guide_content.dart';
import 'package:healty_mobile/presentation/screens/guide_screen.dart';

void main() {
  testWidgets('GuideScreen shows every heading of the web Panduan', (
    tester,
  ) async {
    await tester.pumpWidget(const MaterialApp(home: GuideScreen()));
    await tester.pump();
    // ListView membangun item secara lazy, jadi tiap judul di-scroll dulu sampai terlihat.
    final scrollable = find.byType(Scrollable).first;
    for (final heading in guideHeadings()) {
      await tester.scrollUntilVisible(
        find.text(heading),
        300,
        scrollable: scrollable,
      );
      expect(find.text(heading), findsWidgets, reason: heading);
    }
    expect(find.text('Panggil 119 Sekarang'), findsOneWidget);
  });
}

import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/widgets/loading/skeleton_refresh.dart';

void main() {
  testWidgets('refresh skeleton keeps the previous rows until data returns', (
    tester,
  ) async {
    final response = Completer<void>();
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: SkeletonRefresh(
            onRefresh: () => response.future,
            child: ListView(
              physics: const AlwaysScrollableScrollPhysics(),
              children: const [ListTile(title: Text('Jadwal tersimpan'))],
            ),
          ),
        ),
      ),
    );

    await tester.drag(find.byType(ListView), const Offset(0, 300));
    await tester.pumpAndSettle();

    expect(find.bySemanticsLabel('Memperbarui konten'), findsOneWidget);
    expect(find.text('Jadwal tersimpan'), findsOneWidget);

    response.complete();
    await tester.pumpAndSettle();

    expect(find.bySemanticsLabel('Memperbarui konten'), findsNothing);
    expect(find.text('Jadwal tersimpan'), findsOneWidget);
  });
}

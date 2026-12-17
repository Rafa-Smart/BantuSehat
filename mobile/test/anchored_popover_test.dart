import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/presentation/widgets/anchored_popover.dart';

class _Host extends StatefulWidget {
  const _Host();
  @override
  State<_Host> createState() => _HostState();
}

class _HostState extends State<_Host> {
  bool open = false;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      home: Scaffold(
        body: ListView(
          children: [
            AnchoredPopover(
              open: open,
              onClose: () => setState(() => open = false),
              header: InkWell(
                key: const Key('toggle'),
                onTap: () => setState(() => open = !open),
                child: const SizedBox(
                  height: 48,
                  child: Text('Hari ini · 12 agenda'),
                ),
              ),
              panel: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  for (var i = 0; i < 12; i++)
                    SizedBox(height: 56, child: Text('Item $i')),
                ],
              ),
            ),
            const SizedBox(
              key: Key('below'),
              height: 200,
              child: Text('Widget lain'),
            ),
          ],
        ),
      ),
    );
  }
}

void main() {
  testWidgets('membuka panel tidak menggeser widget di bawahnya', (
    tester,
  ) async {
    await tester.pumpWidget(const _Host());
    final before = tester.getTopLeft(find.byKey(const Key('below')));
    expect(find.text('Item 0'), findsNothing);

    await tester.tap(find.byKey(const Key('toggle')));
    await tester.pumpAndSettle();

    expect(find.text('Item 0'), findsOneWidget);
    expect(tester.getTopLeft(find.byKey(const Key('below'))), before);
  });

  testWidgets('tinggi panel dibatasi dan isi bisa digulir', (tester) async {
    await tester.pumpWidget(const _Host());
    await tester.tap(find.byKey(const Key('toggle')));
    await tester.pumpAndSettle();

    final panel = tester.getSize(find.byType(SingleChildScrollView).last);
    expect(panel.height, lessThanOrEqualTo(320));
    final scrollable = tester.state<ScrollableState>(
      find.byType(Scrollable).last,
    );
    expect(scrollable.position.maxScrollExtent, greaterThan(0));
  });

  testWidgets('ketuk di luar panel menutupnya', (tester) async {
    await tester.pumpWidget(const _Host());
    await tester.tap(find.byKey(const Key('toggle')));
    await tester.pumpAndSettle();
    expect(find.text('Item 0'), findsOneWidget);

    await tester.tapAt(const Offset(780, 580));
    await tester.pumpAndSettle();
    expect(find.text('Item 0'), findsNothing);
  });
}

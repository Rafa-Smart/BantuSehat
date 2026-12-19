import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/entities/soap_group_entity.dart';
import 'package:healty_mobile/presentation/widgets/soap/soap_create_group_dialog.dart';

const _groups = [
  SoapGroupEntity(id: 'g-1', name: 'Luka jatuh', createdAt: '', records: []),
];

Future<SoapGroupTarget?> _open(WidgetTester tester) async {
  SoapGroupTarget? result;
  await tester.pumpWidget(
    MaterialApp(
      home: Builder(
        builder: (context) => Scaffold(
          body: TextButton(
            onPressed: () async {
              result = await showSoapCreateGroupDialog(
                context,
                title: 'Simpan catatan ini ke grup?',
                description: 'Deskripsi',
                confirmLabel: 'Simpan catatan',
                groups: _groups,
              );
            },
            child: const Text('buka'),
          ),
        ),
      ),
    ),
  );
  await tester.tap(find.text('buka'));
  await tester.pumpAndSettle();
  return result;
}

void main() {
  testWidgets('default tanpa grup dan mengembalikan SoapGroupTargetNone', (tester) async {
    late Future<SoapGroupTarget?> pending;
    SoapGroupTarget? picked;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () {
                pending = showSoapCreateGroupDialog(
                  context,
                  title: 'Judul',
                  description: 'Deskripsi',
                  confirmLabel: 'Simpan catatan',
                  groups: _groups,
                ).then((value) => picked = value);
              },
              child: const Text('buka'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();

    expect(find.text('Tanpa grup'), findsOneWidget);
    expect(find.text('Luka jatuh'), findsOneWidget);
    await tester.tap(find.byKey(const Key('soap-create-group-confirm')));
    await tester.pumpAndSettle();
    await pending;

    expect(picked, isA<SoapGroupTargetNone>());
  });

  testWidgets('grup baru kosong ditolak dengan pesan dan dialog tetap terbuka', (tester) async {
    await _open(tester);
    await tester.tap(find.byKey(const Key('soap-create-group-new')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('soap-create-group-confirm')));
    await tester.pumpAndSettle();

    expect(find.byKey(const Key('soap-create-group-name')), findsOneWidget);
    expect(find.text('Simpan catatan'), findsOneWidget);
  });

  testWidgets('memilih grup yang ada mengembalikan SoapGroupTargetExisting', (tester) async {
    late SoapGroupTarget? picked;
    await tester.pumpWidget(
      MaterialApp(
        home: Builder(
          builder: (context) => Scaffold(
            body: TextButton(
              onPressed: () async {
                picked = await showSoapCreateGroupDialog(
                  context,
                  title: 'Judul',
                  description: 'Deskripsi',
                  confirmLabel: 'Simpan catatan',
                  groups: _groups,
                );
              },
              child: const Text('buka'),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('buka'));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('soap-create-group-g-1')));
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('soap-create-group-confirm')));
    await tester.pumpAndSettle();

    expect(picked, isA<SoapGroupTargetExisting>());
    expect((picked! as SoapGroupTargetExisting).groupId, 'g-1');
  });
}

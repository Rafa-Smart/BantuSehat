import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/widgets/floating_nav_dock.dart';

const _moreItems = [
  NavDockItem(Icons.monitor_heart_outlined, 'Deteksi Dini'),
  NavDockItem(Icons.groups_outlined, 'Komunitas'),
];

Widget _host({
  List<NavDockItem> moreItems = _moreItems,
  ValueChanged<int>? onMoreSelected,
  ValueChanged<int>? onIndexChanged,
}) => MaterialApp(
  home: Scaffold(
    body: const SizedBox.expand(),
    bottomNavigationBar: FloatingNavDock(
      currentIndex: 0,
      onIndexChanged: onIndexChanged ?? (_) {},
      moreItems: moreItems,
      onMoreSelected: onMoreSelected,
    ),
  ),
);

void main() {
  testWidgets('dock menampilkan empat tujuan utama tanpa label', (
    tester,
  ) async {
    await tester.pumpWidget(_host());
    for (var index = 0; index < 4; index++) {
      expect(find.byKey(ValueKey('nav-$index')), findsOneWidget);
    }
    expect(find.text('Beranda'), findsNothing);
  });

  testWidgets(
    'menu aksi terbuka bertahap, lalu memanggil callback saat dipilih',
    (tester) async {
      int? selected;
      await tester.pumpWidget(
        _host(onMoreSelected: (index) => selected = index),
      );

      expect(find.text('Komunitas'), findsNothing);
      await tester.tap(find.byKey(const ValueKey('dock-action')));
      await tester.pumpAndSettle();

      expect(find.text('Deteksi Dini'), findsOneWidget);
      expect(find.text('Komunitas'), findsOneWidget);

      await tester.tap(find.byKey(const ValueKey('nav-more-1')));
      await tester.pumpAndSettle();

      expect(selected, 1);
      expect(find.text('Deteksi Dini'), findsNothing);
    },
  );

  testWidgets('menu tertutup saat area di luarnya ditekan', (tester) async {
    await tester.pumpWidget(_host(onMoreSelected: (_) {}));
    await tester.tap(find.byKey(const ValueKey('dock-action')));
    await tester.pumpAndSettle();
    expect(find.text('Komunitas'), findsOneWidget);

    await tester.tapAt(const Offset(20, 20));
    await tester.pumpAndSettle();

    expect(find.text('Komunitas'), findsNothing);
  });

  testWidgets('tombol aksi hilang bila tidak ada pilihan tambahan', (
    tester,
  ) async {
    await tester.pumpWidget(_host(moreItems: const []));
    expect(find.byKey(const ValueKey('dock-action')), findsNothing);
  });

  testWidgets('ketuk ikon dock memanggil onIndexChanged', (tester) async {
    int? changed;
    await tester.pumpWidget(_host(onIndexChanged: (index) => changed = index));
    await tester.tap(find.byKey(const ValueKey('nav-2')));
    await tester.pump();
    expect(changed, 2);
  });
}

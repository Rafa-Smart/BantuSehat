import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/core/widgets/glass_segmented_control.dart';

void main() {
  for (final width in [280.0, 390.0, 680.0]) {
    for (final scale in [1.0, 2.0]) {
      testWidgets('all scanner choices remain usable at $width / $scale', (
        tester,
      ) async {
        tester.view.physicalSize = Size(width, 800);
        tester.view.devicePixelRatio = 1;
        addTearDown(tester.view.resetPhysicalSize);
        addTearDown(tester.view.resetDevicePixelRatio);
        final semantics = tester.ensureSemantics();
        var selected = 0;

        await tester.pumpWidget(
          MaterialApp(
            home: MediaQuery(
              data: MediaQueryData(textScaler: TextScaler.linear(scale)),
              child: Scaffold(
                body: StatefulBuilder(
                  builder: (context, setState) {
                    return Padding(
                      padding: const EdgeInsets.all(20),
                      child: GlassSegmentedControl(
                        items: const [
                          (label: 'LabScan', icon: Icons.description_outlined),
                          (label: 'DermaScan', icon: Icons.fingerprint_rounded),
                          (label: 'WoundScan', icon: Icons.healing_rounded),
                        ],
                        selectedIndex: selected,
                        onChanged: (index) => setState(() => selected = index),
                      ),
                    );
                  },
                ),
              ),
            ),
          ),
        );

        for (var index = 0; index < 3; index++) {
          final button = find.byKey(ValueKey('segment-$index'));
          await tester.tap(button);
          await tester.pumpAndSettle();
          expect(selected, index);
          expect(tester.takeException(), isNull);
          expect(tester.getSize(button).height, greaterThanOrEqualTo(48));
          expect(tester.getTopLeft(button).dx, greaterThanOrEqualTo(0));
          expect(tester.getBottomRight(button).dx, lessThanOrEqualTo(width));
          final label = ['LabScan', 'DermaScan', 'WoundScan'][index];
          expect(
            tester
                .getSemantics(find.bySemanticsLabel(label))
                .getSemanticsData()
                .flagsCollection
                .isSelected,
            ui.Tristate.isTrue,
          );
        }
        semantics.dispose();
      });
    }
  }
}

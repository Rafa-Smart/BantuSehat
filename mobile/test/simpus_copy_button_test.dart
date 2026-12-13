import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/presentation/widgets/simpus_copy_button.dart';

void main() {
  testWidgets('menyalin ringkasan lalu menampilkan status tersalin', (
    tester,
  ) async {
    String? copied;
    tester.binding.defaultBinaryMessenger.setMockMethodCallHandler(
      SystemChannels.platform,
      (call) async {
        if (call.method == 'Clipboard.setData') {
          copied = (call.arguments as Map)['text'] as String?;
        }
        return null;
      },
    );
    await tester.pumpWidget(
      const MaterialApp(
        home: Scaffold(
          body: SimpusCopyButton(bundle: {'patient_initials': 'Tn. A'}),
        ),
      ),
    );
    expect(find.text('Salin ringkasan untuk SIMPUS'), findsOneWidget);

    await tester.tap(find.byType(OutlinedButton));
    await tester.pump();

    expect(copied, startsWith('=== REKAM MEDIS ELEKTRONIK SOAP'));
    expect(copied, contains('Pasien: Tn. A'));
    expect(find.text('Ringkasan tersalin'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));
    expect(find.text('Salin ringkasan untuk SIMPUS'), findsOneWidget);
  });
}

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:healty_mobile/domain/services/early_detection/result_explanation.dart';
import 'package:healty_mobile/domain/services/early_detection/test_guides.dart';
import 'package:healty_mobile/domain/services/indicative_status.dart';
import 'package:healty_mobile/presentation/widgets/early_detection/test_guide_card.dart';

void main() {
  test('penjelasan hasil: ringkasan, alasan, langkah; keandalan rendah menyuruh ulang', () {
    final ex = buildScreeningExplanation(
      title: 'Ketajaman Mata',
      status: IndicativeStatus.consult,
      reliability: ExplanationReliability.low,
      metrics: [(label: 'Mata Kanan', value: '6/6', sublabel: null)],
      purpose: 'Mengetahui ketajaman.',
    );
    expect(ex.sections.map((s) => s.id), ['ringkasan', 'alasan', 'langkah']);
    expect(ex.sections[0].items.first.text, contains('Mata Kanan: 6/6'));
    final why = ex.sections[1].items.map((i) => i.text).join(' ');
    expect(why, contains('Ulangi tes'));
    expect(ex.sections[2].items.first.text, contains('Periksakan'));
    expect(ex.notice, contains('bukan diagnosis'));
  });

  testWidgets(
    'kartu panduan menampilkan untuk apa, persiapan, dan langkah bernomor',
    (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: TestGuideCard(id: TestGuideId.acuity),
            ),
          ),
        ),
      );
      expect(find.textContaining('Untuk apa'), findsOneWidget);
      expect(find.text('YANG PERLU DISIAPKAN'), findsOneWidget);
      expect(find.text('LANGKAH-LANGKAHNYA'), findsOneWidget);
      expect(find.text('1.'), findsOneWidget);
    },
  );
}

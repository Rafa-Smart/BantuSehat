import 'answer_sheet.dart';

class JaegerTrial {
  const JaegerTrial({
    required this.eye,
    required this.level,
    required this.keyword,
    required this.chosen,
  });

  /// 0 = kanan, 1 = kiri.
  final int eye;

  /// Ukuran teks Jaeger (J) yang ditampilkan.
  final int level;

  /// Kata kunci yang seharusnya dipilih.
  final String keyword;

  /// Pilihan pasien; null bila memilih "teks terlalu kecil".
  final String? chosen;
}

List<List<String>> _eyeRows(List<JaegerTrial> trials) => [
  for (final t in trials)
    [
      'Teks J${t.level}',
      'Kata kunci "${t.keyword}"',
      answerText(t.chosen, empty: 'Teks terlalu kecil / tidak terbaca'),
      verdict(t.chosen == t.keyword),
    ],
];

/// Tiap ukuran teks yang dibaca, pilihan pasien, dan benar/salahnya, per mata.
Map<String, Object> buildJaegerAnswerSheet(List<JaegerTrial> trials) =>
    buildAnswerSheet([
      AnswerSheetSection(
        title: 'Mata kanan',
        columns: answerColumns,
        rows: _eyeRows([
          for (final t in trials)
            if (t.eye == 0) t,
        ]),
      ),
      AnswerSheetSection(
        title: 'Mata kiri',
        columns: answerColumns,
        rows: _eyeRows([
          for (final t in trials)
            if (t.eye == 1) t,
        ]),
      ),
    ]);

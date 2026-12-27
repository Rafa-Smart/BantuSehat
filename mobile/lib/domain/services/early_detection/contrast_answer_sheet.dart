import 'answer_sheet.dart';

class ContrastTrial {
  const ContrastTrial({
    required this.eye,
    required this.logCs,
    required this.letter,
    required this.chosen,
  });

  /// 0 = kanan, 1 = kiri.
  final int eye;

  /// Tingkat kontras (log CS) saat huruf ditampilkan.
  final double logCs;
  final String letter;

  /// Huruf pilihan pasien; null bila memilih "tidak terbaca".
  final String? chosen;
}

List<List<String>> _eyeRows(List<ContrastTrial> trials) => [
  for (var i = 0; i < trials.length; i++)
    [
      'Huruf ${i + 1} · log CS ${trials[i].logCs.toStringAsFixed(2)}',
      'Huruf ${trials[i].letter}',
      answerText(trials[i].chosen, empty: 'Tidak terbaca'),
      verdict(trials[i].chosen == trials[i].letter),
    ],
];

/// Tiap huruf yang ditampilkan pada kontras tertentu, jawaban pasien, dan benar/salahnya.
Map<String, Object> buildContrastAnswerSheet(List<ContrastTrial> trials) =>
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

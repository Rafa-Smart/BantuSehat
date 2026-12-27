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

const _columns = [
  'Butir',
  'Huruf yang ditampilkan',
  'Huruf yang benar',
  'Jawaban pasien',
  'Hasil',
];

List<List<String>> _eyeRows(List<ContrastTrial> trials, List<String> images) =>
    [
      for (var i = 0; i < trials.length; i++)
        [
          'Huruf ${i + 1} · log CS ${trials[i].logCs.toStringAsFixed(2)}',
          i < images.length ? images[i] : '',
          'Huruf ${trials[i].letter}',
          answerText(trials[i].chosen, empty: 'Tidak terbaca'),
          verdict(trials[i].chosen == trials[i].letter),
        ],
    ];

/// Tiap huruf yang ditampilkan pada kontras tertentu, jawaban pasien, dan benar/salahnya.
/// [images] sejajar dengan [trials].
Map<String, Object> buildContrastAnswerSheet(
  List<ContrastTrial> trials, [
  List<String> images = const [],
]) => buildAnswerSheet([
  for (final eye in const [0, 1]) ..._sections(trials, images, eye),
]);

List<AnswerSheetSection> _sections(
  List<ContrastTrial> trials,
  List<String> images,
  int eye,
) {
  final picked = [
    for (var i = 0; i < trials.length; i++)
      if (trials[i].eye == eye) i,
  ];
  return [
    AnswerSheetSection(
      title: eye == 0 ? 'Mata kanan' : 'Mata kiri',
      columns: _columns,
      rows: _eyeRows(
        [for (final i in picked) trials[i]],
        [for (final i in picked) i < images.length ? images[i] : ''],
      ),
    ),
  ];
}

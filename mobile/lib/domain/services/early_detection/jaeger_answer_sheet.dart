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

const _columns = [
  'Butir',
  'Teks yang ditampilkan',
  'Kata kunci yang benar',
  'Jawaban pasien',
  'Hasil',
];

List<List<String>> _eyeRows(List<JaegerTrial> trials, List<String> images) => [
  for (var i = 0; i < trials.length; i++)
    ..._row(trials[i], i < images.length ? images[i] : ''),
];

List<List<String>> _row(JaegerTrial t, String image) => [
  [
    'Teks J${t.level}',
    image,
    'Kata kunci "${t.keyword}"',
    answerText(t.chosen, empty: 'Teks terlalu kecil / tidak terbaca'),
    verdict(t.chosen == t.keyword),
  ],
];

/// Tiap ukuran teks yang dibaca, pilihan pasien, dan benar/salahnya, per mata.
/// [images] sejajar dengan [trials].
Map<String, Object> buildJaegerAnswerSheet(
  List<JaegerTrial> trials, [
  List<String> images = const [],
]) => buildAnswerSheet([
  for (final eye in const [0, 1])
    AnswerSheetSection(
      title: eye == 0 ? 'Mata kanan' : 'Mata kiri',
      columns: _columns,
      rows: _eyeRows(
        [
          for (final t in trials)
            if (t.eye == eye) t,
        ],
        [
          for (var i = 0; i < trials.length; i++)
            if (trials[i].eye == eye) i < images.length ? images[i] : '',
        ],
      ),
    ),
]);

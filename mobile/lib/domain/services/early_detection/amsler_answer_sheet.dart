import 'answer_sheet.dart';

const _markLabel = {
  'wavy': 'Garis bergelombang',
  'scotoma': 'Bagian hilang',
  'blur': 'Buram / mengecil',
};

List<List<String>> _eyeRows(Map<String, String> marks) => marks.isEmpty
    ? [
        ['Area yang ditandai', 'Tidak ada: semua garis tampak lurus'],
      ]
    : [
        for (final e in marks.entries)
          ['Kotak ${e.key}', _markLabel[e.value] ?? e.value],
      ];

/// Tiap kotak yang ditandai pasien beserta jenis gangguannya, per mata.
/// [rightMarks]/[leftMarks]: kunci kotak -> nama jenis tanda (`wavy`, `scotoma`, `blur`).
Map<String, Object> buildAmslerAnswerSheet(
  Map<String, String> rightMarks,
  Map<String, String> leftMarks,
  bool usesLens,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Kondisi tes',
    columns: observationColumns,
    rows: [
      ['Memakai kacamata/lensa kontak?', yesNo(usesLens)],
    ],
  ),
  AnswerSheetSection(
    title: 'Mata kanan',
    columns: observationColumns,
    rows: _eyeRows(rightMarks),
  ),
  AnswerSheetSection(
    title: 'Mata kiri',
    columns: observationColumns,
    rows: _eyeRows(leftMarks),
  ),
]);

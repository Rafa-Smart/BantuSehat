import 'answer_sheet.dart';

const _prefLabel = {
  'red': 'Merah lebih jelas',
  'green': 'Hijau lebih jelas',
  'equal': 'Sama jelas',
};

List<List<String>> _eyeRows(List<String> trials) => [
  for (var i = 0; i < trials.length; i++)
    ['Percobaan ${i + 1}', _prefLabel[trials[i]] ?? trials[i]],
];

Map<String, Object> buildDuochromeAnswerSheet(
  List<String> right,
  List<String> left,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Mata kanan',
    columns: observationColumns,
    rows: _eyeRows(right),
  ),
  AnswerSheetSection(
    title: 'Mata kiri',
    columns: observationColumns,
    rows: _eyeRows(left),
  ),
]);

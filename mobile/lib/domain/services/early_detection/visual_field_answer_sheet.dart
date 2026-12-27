import 'answer_sheet.dart';

class VisualFieldTrace {
  const VisualFieldTrace({
    required this.trials,
    required this.falsePositives,
    required this.fixationLosses,
  });

  final List<({String quadrant, bool seen, int? rtMs})> trials;
  final int falsePositives;
  final int fixationLosses;
}

const _quadrantLabel = {
  'upperLeft': 'Kiri atas',
  'upperRight': 'Kanan atas',
  'lowerLeft': 'Kiri bawah',
  'lowerRight': 'Kanan bawah',
};

List<List<String>> _eyeRows(VisualFieldTrace trace, String image) => [
  if (image.isNotEmpty)
    [
      'Peta pandangan (hijau terlihat, merah terlewat)',
      'Titik tengah = tempat menatap',
      image,
    ],
  for (var i = 0; i < trace.trials.length; i++)
    [
      'Kilat ${i + 1}',
      'Kuadran ${_quadrantLabel[trace.trials[i].quadrant] ?? trace.trials[i].quadrant}',
      trace.trials[i].seen
          ? 'Menekan${trace.trials[i].rtMs == null ? '' : ' (${trace.trials[i].rtMs} ms)'}'
          : 'Tidak menekan',
      trace.trials[i].seen ? 'Terlihat' : 'Terlewat',
    ],
];

List<List<String>> _controlRows(VisualFieldTrace trace) => [
  ['Menekan saat tidak ada kilat', '${trace.falsePositives} kali'],
  [
    'Tidak menatap titik tengah (fiksasi hilang)',
    '${trace.fixationLosses} kali',
  ],
];

/// Tiap kilat (kuadran, ditekan atau tidak, waktu reaksi) serta kontrol keandalan, per mata.
Map<String, Object> buildVisualFieldAnswerSheet(
  VisualFieldTrace right,
  VisualFieldTrace left, {
  String rightImage = '',
  String leftImage = '',
}) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Mata kanan',
    columns: answerColumns,
    rows: _eyeRows(right, rightImage),
  ),
  AnswerSheetSection(
    title: 'Mata kanan · kontrol keandalan',
    columns: observationColumns,
    rows: _controlRows(right),
  ),
  AnswerSheetSection(
    title: 'Mata kiri',
    columns: answerColumns,
    rows: _eyeRows(left, leftImage),
  ),
  AnswerSheetSection(
    title: 'Mata kiri · kontrol keandalan',
    columns: observationColumns,
    rows: _controlRows(left),
  ),
]);

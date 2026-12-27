import 'answer_sheet.dart';

class AstigmatismEyeAnswer {
  const AstigmatismEyeAnswer({
    required this.uniform,
    required this.axes,
    required this.orthoConfirmed,
  });

  final bool uniform;

  /// Jam pada piringan yang tampak lebih gelap.
  final List<int> axes;

  /// Garis tegak lurus (+90°) dicek dan cocok.
  final bool orthoConfirmed;
}

List<List<String>> _eyeRows(AstigmatismEyeAnswer eye) => [
  ['Semua garis tampak sama tegas?', yesNo(eye.uniform)],
  if (!eye.uniform) ...[
    [
      'Garis yang tampak lebih tegas',
      'Jam ${eye.axes.isEmpty ? '-' : eye.axes.join(', ')}',
    ],
    ['Cek garis tegak lurus (+90°) cocok?', yesNo(eye.orthoConfirmed)],
  ],
];

Map<String, Object> buildAstigmatismAnswerSheet(
  AstigmatismEyeAnswer right,
  AstigmatismEyeAnswer left,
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
    rows: _eyeRows(right),
  ),
  AnswerSheetSection(
    title: 'Mata kiri',
    columns: observationColumns,
    rows: _eyeRows(left),
  ),
]);

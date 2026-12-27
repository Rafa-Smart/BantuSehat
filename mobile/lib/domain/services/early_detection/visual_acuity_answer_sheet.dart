import '../visual_acuity_staircase.dart';
import 'answer_sheet.dart';

List<List<String>> _eyeRows(List<VisualAcuityTrialRecord> trials) => [
  for (var i = 0; i < trials.length; i++)
    [
      'Percobaan ${i + 1} · logMAR ${trials[i].logMar.toStringAsFixed(1)}',
      'Arah bukaan ${directionText(trials[i].expectedDirection)}',
      directionText(trials[i].responseDirection),
      verdict(trials[i].correct),
    ],
];

/// Satu tabel per mata: ukuran simbol (logMAR), arah yang benar, jawaban pasien, benar/salah.
Map<String, Object> buildVisualAcuityAnswerSheet(
  List<VisualAcuityTrialRecord> right,
  List<VisualAcuityTrialRecord> left,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Mata kanan',
    columns: answerColumns,
    rows: _eyeRows(right),
  ),
  AnswerSheetSection(
    title: 'Mata kiri',
    columns: answerColumns,
    rows: _eyeRows(left),
  ),
]);

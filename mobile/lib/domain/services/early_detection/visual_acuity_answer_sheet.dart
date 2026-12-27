import '../visual_acuity_staircase.dart';
import 'answer_sheet.dart';

const _columns = [
  'Butir',
  'Simbol yang ditampilkan',
  'Arah bukaan benar',
  'Jawaban pasien',
  'Hasil',
];

List<List<String>> _eyeRows(
  List<VisualAcuityTrialRecord> trials,
  List<String> images,
) => [
  for (var i = 0; i < trials.length; i++)
    [
      'Percobaan ${i + 1} · logMAR ${trials[i].logMar.toStringAsFixed(1)}',
      i < images.length ? images[i] : '',
      'Arah bukaan ${directionText(trials[i].expectedDirection)}',
      directionText(trials[i].responseDirection),
      verdict(trials[i].correct),
    ],
];

/// Satu tabel per mata: ukuran simbol (logMAR), arah yang benar, jawaban pasien, benar/salah.
Map<String, Object> buildVisualAcuityAnswerSheet(
  List<VisualAcuityTrialRecord> right,
  List<VisualAcuityTrialRecord> left, {
  List<String> rightImages = const [],
  List<String> leftImages = const [],
}) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Mata kanan',
    columns: _columns,
    rows: _eyeRows(right, rightImages),
  ),
  AnswerSheetSection(
    title: 'Mata kiri',
    columns: _columns,
    rows: _eyeRows(left, leftImages),
  ),
]);

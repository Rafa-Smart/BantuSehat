import '../hearing_screening_service.dart';
import 'answer_sheet.dart';
import 'answer_tone.dart';

const _earLabel = {'right': 'Telinga kanan', 'left': 'Telinga kiri'};

/// Bilangan bulat ditulis tanpa ".0" agar sama dengan web.
String _db(double value) =>
    value == value.roundToDouble() ? '${value.toInt()}' : '$value';

List<List<String>> _thresholdRows(String ear, Map<int, double?> thresholds) => [
  for (final e in thresholds.entries)
    [
      '${_earLabel[ear]} · ${e.key} Hz',
      e.value == null ? 'Ambang pendengaran' : toneCell(e.key, ear, e.value!),
      e.value == null
          ? 'Tidak terdengar sampai level tertinggi'
          : '${_db(e.value!)} dB relatif',
      e.value == null ? 'Tidak terdengar' : 'Terdengar',
    ],
];

List<String> _responseRow(HughsonWestlakeResponse r, int index) {
  final where = '${_earLabel[r.ear]} · ${r.frequencyHz} Hz';
  if (r.isCatchTrial) {
    return [
      'Nada ${index + 1} · $where',
      'Tanpa suara (kontrol)',
      r.heard ? 'Mengaku mendengar' : 'Tidak mendengar',
      r.heard ? 'Salah' : 'Benar',
    ];
  }
  return [
    'Nada ${index + 1} · $where',
    toneCell(r.frequencyHz, r.ear, r.relativeDb),
    r.heard ? 'Mendengar' : 'Tidak mendengar',
    r.heard ? 'Terdengar' : 'Tidak terdengar',
  ];
}

/// Ambang per frekuensi dan telinga, lalu seluruh respons pasien berurutan (termasuk nada kosong sebagai kontrol).
Map<String, Object> buildHearingAnswerSheet(
  HughsonWestlakeSummary summary,
  List<HughsonWestlakeResponse> responses,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Ambang per frekuensi',
    columns: answerColumns,
    rows: [
      ..._thresholdRows('right', summary.rightThresholdRelDb),
      ..._thresholdRows('left', summary.leftThresholdRelDb),
    ],
  ),
  AnswerSheetSection(
    title: 'Seluruh respons (berurutan)',
    columns: answerColumns,
    rows: [
      for (var i = 0; i < responses.length; i++) _responseRow(responses[i], i),
    ],
  ),
]);

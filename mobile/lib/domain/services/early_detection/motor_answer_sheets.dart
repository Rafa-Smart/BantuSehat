import '../motor_assessment_service.dart';
import 'answer_sheet.dart';

const _columns = ['Yang diminta', 'Hasil pengukuran'];
const _hand = {'right': 'tangan kanan', 'left': 'tangan kiri'};

/// Angka bulat ditulis tanpa ".0" agar sama dengan web.
String _n(num v) => v == v.roundToDouble() ? '${v.toInt()}' : '$v';

/// Gambar spiral: tugas yang diminta dan hasil ukur pada gambar pasien.
Map<String, Object> buildSpiralAnswerSheet(
  String hand,
  SpiralSummary s,
  int pointCount, {
  String image = '',
}) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Gambar spiral',
    columns: _columns,
    rows: [
      [
        'Tugas',
        'Menggambar spiral mengikuti garis panduan dengan ${_hand[hand]}',
      ],
      if (image.isNotEmpty)
        ['Gambar pasien (biru) pada pola panduan (abu-abu)', image],
      [
        'Titik gambar terekam',
        '$pointCount titik dalam ${_n((s.durationMs / 100).round() / 10)} detik',
      ],
      [
        'Simpangan dari garis panduan',
        'rata-rata ${_n(s.meanRadialErrorPx)} px, terbesar ${_n(s.maxRadialErrorPx)} px',
      ],
      [
        'Kecepatan goresan',
        'rata-rata ${_n(s.meanSpeedPxPerSec)} px/detik, variasi ${_n(s.speedCvPct)}%',
      ],
      [
        'Getaran garis',
        '${_n(s.dominantTremorHz)} Hz dominan, rasio pita getaran ${_n(s.tremorBandRatio)}',
      ],
    ],
  ),
]);

/// Ketuk jari: tugas, jumlah ketukan per 2 detik, dan kestabilan irama.
Map<String, Object> buildTappingAnswerSheet(
  String hand,
  TappingSummary s,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Ketuk jari 10 detik',
    columns: _columns,
    rows: [
      [
        'Tugas',
        'Mengetuk bantalan yang menyala bergantian secepat mungkin dengan ${_hand[hand]} selama 10 detik',
      ],
      [
        'Jumlah ketukan',
        '${s.totalTaps} ketukan (${_n(s.frequencyHz)} per detik)',
      ],
      for (var i = 0; i < s.binCounts5.length; i++)
        ['Detik ${i * 2}–${(i + 1) * 2}', '${s.binCounts5[i]} ketukan'],
      [
        'Kestabilan irama',
        'jeda rata-rata ${_n(s.meanItiMs)} ms, variasi ${_n(s.itiCvPct)}%',
      ],
      [
        'Melambat di akhir',
        'rasio kelelahan ${_n(s.fatigueRatio)}, ragu ${s.hesitationCount} kali',
      ],
    ],
  ),
]);

/// Keseimbangan (Romberg): tugas dua tahap dan ayunan tubuh tiap tahap.
Map<String, Object> buildBalanceAnswerSheet({
  required double openArea,
  required double closedArea,
  required double ratio,
}) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Tes keseimbangan',
    columns: _columns,
    rows: [
      ['Tugas', 'Berdiri diam, mata terbuka lalu mata tertutup'],
      ['Area goyangan mata terbuka', _n(openArea)],
      ['Area goyangan mata tertutup', _n(closedArea)],
      ['Rasio mata tertutup/terbuka', '${_n(ratio)}×'],
    ],
  ),
]);

/// Getaran tangan: posisi tangan yang diminta dan hasil sensor.
Map<String, Object> buildTremorAnswerSheet({
  required String hand,
  required String posture,
  required double rms,
  required double frequencyHz,
  required double bandRatio,
  required int sampleCount,
}) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Getaran tangan',
    columns: _columns,
    rows: [
      ['Tugas', 'Menahan ${_hand[hand]} diam pada posisi "$posture"'],
      ['Kekuatan getaran', '${_n(rms)} m/s²'],
      [
        'Getaran dominan',
        '${_n(frequencyHz)} Hz, rasio pita 4–12 Hz ${_n(bandRatio)}',
      ],
      ['Data sensor', '$sampleCount pembacaan'],
    ],
  ),
]);

import 'answer_sheet.dart';

const _lapseMs = 500;

/// Tes reaksi: waktu tiap percobaan, plus berapa kali menekan sebelum lampu hijau.
Map<String, Object> buildReactionAnswerSheet(
  List<int> samplesMs,
  int falseStarts,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Waktu reaksi per percobaan',
    columns: answerColumns,
    rows: [
      for (var i = 0; i < samplesMs.length; i++)
        [
          'Percobaan ${i + 1}',
          'Lampu hijau muncul',
          '${samplesMs[i]} ms',
          samplesMs[i] >= _lapseMs ? 'Lambat (≥500 ms)' : 'Normal',
        ],
    ],
  ),
  AnswerSheetSection(
    title: 'Kontrol',
    columns: observationColumns,
    rows: [
      ['Menekan sebelum lampu hijau', '$falseStarts kali'],
    ],
  ),
]);

/// Ingat 5 kata: tiap kata target, apakah disebut bebas, apakah dipilih saat dikenali; plus pilihan keliru.
Map<String, Object> buildRecallAnswerSheet({
  required List<String> targets,
  required String freeText,
  required List<String> picked,
  required int mathCorrect,
  required int mathTotal,
}) {
  final free = freeText
      .toLowerCase()
      .split(RegExp(r'[\s,;.\n]+'))
      .where((t) => t.isNotEmpty)
      .toSet();
  final wrongPicks = [
    for (final w in picked)
      if (!targets.contains(w)) w,
  ];
  return buildAnswerSheet([
    AnswerSheetSection(
      title: 'Kata yang harus diingat',
      columns: answerColumns,
      rows: [
        for (var i = 0; i < targets.length; i++)
          [
            'Kata ${i + 1}',
            targets[i],
            '${free.contains(targets[i].toLowerCase()) ? 'Disebut bebas' : 'Tidak disebut'} · ${picked.contains(targets[i]) ? 'dipilih saat dikenali' : 'tidak dipilih'}',
            verdict(
              free.contains(targets[i].toLowerCase()) ||
                  picked.contains(targets[i]),
            ),
          ],
      ],
    ),
    AnswerSheetSection(
      title: 'Jawaban lain',
      columns: observationColumns,
      rows: [
        [
          'Yang diketik pasien',
          answerText(freeText.trim(), empty: 'Tidak mengetik apa pun'),
        ],
        [
          'Kata keliru yang dipilih (bukan target)',
          wrongPicks.isEmpty ? 'Tidak ada' : wrongPicks.join(', '),
        ],
        ['Hitung selingan benar', '$mathCorrect dari $mathTotal'],
      ],
    ),
  ]);
}

class StroopLogEntry {
  const StroopLogEntry({
    required this.condition,
    required this.word,
    required this.inkLabel,
    required this.chosenLabel,
    required this.rtMs,
  });

  /// `neutral` | `congruent` | `incongruent`.
  final String condition;
  final String word;
  final String inkLabel;
  final String chosenLabel;
  final int rtMs;
}

const _conditionLabel = {
  'neutral': 'netral',
  'congruent': 'sejalan',
  'incongruent': 'bertentangan',
};

/// Stroop: tiap kata, warna tintanya, warna yang dipilih pasien, waktu reaksi.
Map<String, Object> buildStroopAnswerSheet(
  List<StroopLogEntry> log, [
  List<String> images = const [],
]) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Jawaban per butir',
    columns: const [
      'Butir',
      'Gambar yang dilihat',
      'Kata → warna tinta',
      'Jawaban pasien',
      'Hasil',
    ],
    rows: [
      for (var i = 0; i < log.length; i++)
        [
          'Butir ${i + 1} · ${_conditionLabel[log[i].condition] ?? log[i].condition}',
          i < images.length ? images[i] : '',
          '${log[i].word} → tinta ${log[i].inkLabel}',
          '${log[i].chosenLabel} (${log[i].rtMs} ms)',
          verdict(log[i].chosenLabel == log[i].inkLabel),
        ],
    ],
  ),
]);

class DigitAttempt {
  const DigitAttempt({
    required this.backward,
    required this.length,
    required this.expected,
    required this.input,
    required this.correct,
  });

  final bool backward;
  final int length;
  final String expected;
  final String input;
  final bool correct;
}

/// Ingat angka: tiap urutan yang diperdengarkan, kunci jawaban, ketikan pasien.
Map<String, Object> buildDigitSpanAnswerSheet(
  List<DigitAttempt> attempts,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Jawaban per urutan',
    columns: const ['Butir', 'Jawaban yang benar', 'Jawaban pasien', 'Hasil'],
    rows: [
      for (var i = 0; i < attempts.length; i++)
        [
          'Urutan ${i + 1} · ${attempts[i].backward ? 'mundur' : 'maju'}, ${attempts[i].length} angka',
          attempts[i].expected,
          answerText(attempts[i].input.trim(), empty: 'Kosong'),
          verdict(attempts[i].correct),
        ],
    ],
  ),
]);

class TrailTap {
  const TrailTap({
    required this.expected,
    required this.tapped,
    required this.sinceLastMs,
  });

  final String expected;
  final String tapped;
  final int sinceLastMs;
}

/// Sambung titik: tiap ketukan (titik yang seharusnya, titik yang diketuk, jeda sejak ketukan sebelumnya).
Map<String, Object> buildTrailAnswerSheet(List<TrailTap> taps) =>
    buildAnswerSheet([
      AnswerSheetSection(
        title: 'Ketukan berurutan',
        columns: const [
          'Butir',
          'Titik yang seharusnya',
          'Titik yang diketuk',
          'Hasil',
        ],
        rows: [
          for (var i = 0; i < taps.length; i++)
            [
              'Ketukan ${i + 1} (+${taps[i].sinceLastMs} ms)',
              taps[i].expected,
              taps[i].tapped,
              verdict(taps[i].expected == taps[i].tapped),
            ],
        ],
      ),
    ]);

/// Simbol-angka: jumlah benar per 30 detik dan ketepatan keseluruhan.
Map<String, Object> buildSdmtAnswerSheet(
  List<int> segments,
  int correct,
  int attempts,
) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Jawaban benar per 30 detik',
    columns: observationColumns,
    rows: [
      for (var i = 0; i < segments.length; i++)
        ['Detik ${i * 30}–${(i + 1) * 30}', '${segments[i]} benar'],
      ['Total', '$correct benar dari $attempts percobaan'],
    ],
  ),
]);

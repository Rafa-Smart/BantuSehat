import 'answer_sheet.dart';
import 'replay_sheet.dart';

/// Warna tinta Stroop untuk pemutar ulang (sama dengan web `STROOP_COLORS`).
const _stroopInkHex = {
  'MERAH': '#dc2626',
  'HIJAU': '#16a34a',
  'BIRU': '#2563eb',
  'KUNING': '#ca8a04',
};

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
  ...replaySections([
    for (final ms in samplesMs)
      ReplayStep(
        stim: 'Lampu hijau muncul',
        resp: 'Menekan',
        rtMs: ms,
        ok: ms < _lapseMs,
      ),
  ]),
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
    ...replaySections([
      for (final word in targets) ReplayStep(stim: 'Ingat kata: $word'),
      ReplayStep(
        stim: 'Tulis kata yang diingat',
        resp: answerText(freeText.trim(), empty: 'Tidak mengetik apa pun'),
      ),
      ReplayStep(
        stim: 'Pilih kata yang tadi dilihat',
        resp: picked.isEmpty ? 'Tidak memilih' : picked.join(', '),
      ),
      ReplayStep(
        stim: 'Hitung selingan',
        resp: '$mathCorrect dari $mathTotal benar',
      ),
    ]),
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
  ...replaySections([
    for (final e in log)
      ReplayStep(
        stim: e.word,
        ink: _stroopInkHex[e.inkLabel],
        resp: e.chosenLabel,
        rtMs: e.rtMs,
        ok: e.chosenLabel == e.inkLabel,
      ),
  ]),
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
  ...replaySections([
    for (final a in attempts)
      ReplayStep(
        stim:
            '${a.backward ? 'Ucapkan mundur' : 'Ucapkan maju'}: ${a.expected.split('').join(' ')}',
        resp: answerText(a.input.trim(), empty: 'Kosong'),
        ok: a.correct,
      ),
  ]),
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
      ...replaySections([
        for (final t in taps)
          ReplayStep(
            stim: 'Ketuk titik ${t.expected}',
            resp: 'Mengetuk ${t.tapped}',
            rtMs: t.sinceLastMs,
            ok: t.expected == t.tapped,
          ),
      ]),
    ]);

class SdmtAttempt {
  const SdmtAttempt({
    required this.symbol,
    required this.expected,
    required this.pressed,
    required this.sinceLastMs,
  });

  final String symbol;
  final int expected;
  final int pressed;
  final int sinceLastMs;
}

/// Simbol-angka: jumlah benar per 30 detik dan ketepatan keseluruhan.
Map<String, Object> buildSdmtAnswerSheet(
  List<int> segments,
  int correct,
  int attempts, [
  List<SdmtAttempt> log = const [],
]) => buildAnswerSheet([
  AnswerSheetSection(
    title: 'Jawaban benar per 30 detik',
    columns: observationColumns,
    rows: [
      for (var i = 0; i < segments.length; i++)
        ['Detik ${i * 30}–${(i + 1) * 30}', '${segments[i]} benar'],
      ['Total', '$correct benar dari $attempts percobaan'],
    ],
  ),
  ...replaySections([
    for (final a in log)
      ReplayStep(
        stim: 'Simbol ${a.symbol} (kunci: ${a.expected})',
        resp: 'Menekan ${a.pressed}',
        rtMs: a.sinceLastMs,
        ok: a.pressed == a.expected,
      ),
  ]),
]);

import 'answer_sheet.dart';

/// Putar ulang tes: bagian lembar jawaban bertajuk [replayTitle] yang dimainkan dokter sebagai urutan layar.
/// Tiap baris satu langkah: yang tampil, warna tinta, jawaban pasien, waktu reaksi (ms), hasil.
/// Sama dengan web `replay-sheet.ts` dan backend `soap_answer_sheet.py`.
const replayTitle = 'Putar ulang tes';
const replayColumns = [
  'Layar yang tampil',
  'Warna tinta',
  'Jawaban pasien',
  'Waktu reaksi (ms)',
  'Hasil',
];

/// Jeda tampilan saat langkah tak punya waktu reaksi tercatat, dan jeda antar langkah.
const replayDefaultResponseMs = 1200;
const replayGapMs = 500;

class ReplayStep {
  const ReplayStep({
    required this.stim,
    this.ink,
    this.resp,
    this.rtMs,
    this.ok,
  });

  final String stim;
  final String? ink;
  final String? resp;
  final int? rtMs;
  final bool? ok;
}

List<AnswerSheetSection> replaySections(List<ReplayStep> steps) => [
  if (steps.isNotEmpty)
    AnswerSheetSection(
      title: replayTitle,
      columns: replayColumns,
      rows: [
        for (final s in steps)
          [
            s.stim,
            s.ink ?? '',
            s.resp ?? '',
            s.rtMs == null ? '' : '${s.rtMs}',
            s.ok == null
                ? ''
                : s.ok!
                ? 'Benar'
                : 'Salah',
          ],
      ],
    ),
];

bool isReplaySection(String title) => title == replayTitle;

final _ink = RegExp(r'^#[0-9a-fA-F]{3,8}$');

List<ReplayStep> parseReplaySteps(List<List<String>> rows) => [
  for (final r in rows)
    ReplayStep(
      stim: r.isNotEmpty ? r[0] : '',
      ink: r.length > 1 && _ink.hasMatch(r[1]) ? r[1] : null,
      resp: r.length > 2 && r[2].isNotEmpty ? r[2] : null,
      rtMs: r.length > 3 ? int.tryParse(r[3]) : null,
      ok: r.length > 4
          ? (r[4] == 'Benar'
                ? true
                : r[4] == 'Salah'
                ? false
                : null)
          : null,
    ),
];

class ReplayMoment {
  const ReplayMoment(this.stimAtMs, this.respAtMs);

  final int stimAtMs;
  final int respAtMs;
}

/// Waktu tampil stimulus dan jawabannya per langkah; memakai waktu reaksi nyata bila ada.
List<ReplayMoment> replayTimeline(List<ReplayStep> steps) {
  var clock = 0;
  final out = <ReplayMoment>[];
  for (final s in steps) {
    final stimAt = clock;
    final respAt = stimAt + (s.rtMs ?? replayDefaultResponseMs);
    out.add(ReplayMoment(stimAt, respAt));
    clock = respAt + replayGapMs;
  }
  return out;
}

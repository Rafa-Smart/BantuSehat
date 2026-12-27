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
const replayNoteMs = 3000;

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

const _digitShowMs = 1000;

/// Jenis layar tiap langkah: kolom pertama ditulis `jenis:isi`, mis. `stroop:MERAH`.
/// Tanpa awalan dikenal, langkah dimainkan sebagai teks biasa.
const replayKinds = [
  'pvt',
  'stroop',
  'layout',
  'trail',
  'words',
  'math',
  'free',
  'pick',
  'digits',
  'sdmt',
];

String stimOf(String kind, [String payload = '']) => '$kind:$payload';

({String kind, String payload}) splitStim(String stim) {
  final at = stim.indexOf(':');
  final head = at > 0 ? stim.substring(0, at) : '';
  return replayKinds.contains(head)
      ? (kind: head, payload: stim.substring(at + 1))
      : (kind: 'text', payload: stim);
}

/// Lama sebuah langkah bila waktu reaksi tidak tercatat: cukup untuk membaca/mengetik.
int defaultStepMs(ReplayStep step) {
  final (:kind, :payload) = splitStim(step.stim);
  switch (kind) {
    case 'words':
      return replayNoteMs + 1500;
    case 'digits':
      final digits =
          (payload.split('|').length > 1 ? payload.split('|')[1] : '')
              .split(' ')
              .where((d) => d.isNotEmpty)
              .length;
      return digits * _digitShowMs + 2500;
    case 'math':
    case 'free':
    case 'pick':
      return replayNoteMs;
    default:
      return replayDefaultResponseMs;
  }
}

/// Waktu tampil stimulus dan jawabannya per langkah; memakai waktu reaksi nyata bila ada.
List<ReplayMoment> replayTimeline(List<ReplayStep> steps) {
  var clock = 0;
  final out = <ReplayMoment>[];
  for (final s in steps) {
    final stimAt = clock;
    final respAt = stimAt + (s.rtMs ?? defaultStepMs(s));
    out.add(ReplayMoment(stimAt, respAt));
    clock = respAt + replayGapMs;
  }
  return out;
}

class ReplayFrame {
  const ReplayFrame({
    required this.index,
    required this.answered,
    required this.inGap,
    required this.sinceStimMs,
  });

  /// Langkah yang sedang tampil (-1 sebelum mulai).
  final int index;
  final bool answered;
  final bool inGap;
  final int sinceStimMs;
}

ReplayFrame frameAt(List<ReplayMoment> timeline, int clock) {
  var index = -1;
  for (var i = 0; i < timeline.length; i++) {
    if (timeline[i].stimAtMs <= clock) index = i;
  }
  if (index < 0) {
    return const ReplayFrame(
      index: -1,
      answered: false,
      inGap: false,
      sinceStimMs: 0,
    );
  }
  final m = timeline[index];
  return ReplayFrame(
    index: index,
    answered: clock >= m.respAtMs,
    inGap: clock >= m.respAtMs + 120 && index < timeline.length - 1,
    sinceStimMs: clock - m.stimAtMs,
  );
}

class TrailPoint {
  const TrailPoint(this.label, this.nx, this.ny);

  final String label;
  final double nx;
  final double ny;
}

final _layoutPart = RegExp(r'^(.+)@(\d+),(\d+)$');

/// Pisahkan baris `layout:` (letak lingkaran) dari langkah yang benar-benar dimainkan.
({List<ReplayStep> steps, List<TrailPoint> nodes}) splitReplay(
  List<ReplayStep> all,
) {
  final nodes = <TrailPoint>[];
  final play = <ReplayStep>[];
  for (final s in all) {
    final (:kind, :payload) = splitStim(s.stim);
    if (kind != 'layout') {
      play.add(s);
      continue;
    }
    for (final part in payload.split(';')) {
      final m = _layoutPart.firstMatch(part);
      if (m != null) {
        nodes.add(
          TrailPoint(
            m.group(1)!,
            int.parse(m.group(2)!) / 100,
            int.parse(m.group(3)!) / 100,
          ),
        );
      }
    }
  }
  return (steps: play, nodes: nodes);
}

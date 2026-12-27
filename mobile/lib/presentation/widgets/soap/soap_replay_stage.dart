import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../domain/services/early_detection/replay_sheet.dart';
import '../cognitive/digit_stage.dart';
import '../cognitive/pvt_stage.dart';
import '../cognitive/recall_stages.dart';
import '../cognitive/sdmt_stage.dart';
import '../cognitive/stroop_stage.dart';
import '../cognitive/trail_stage.dart';

const _digitShowMs = 1000;

String _noneIf(String? v) =>
    v == null || v == 'Tidak mengetik apa pun' || v == 'Tidak memilih' ? '' : v;

/// Layar tes asli (widget yang sama dengan tes langsung) dimainkan dari data jawaban.
class ReplayStage extends StatelessWidget {
  const ReplayStage({
    super.key,
    required this.steps,
    required this.nodes,
    required this.frame,
  });

  final List<ReplayStep> steps;
  final List<TrailPoint> nodes;
  final ReplayFrame frame;

  @override
  Widget build(BuildContext context) {
    if (frame.index < 0) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 36),
        child: Center(
          child: Text(
            'Tekan Putar untuk melihat tes sebagaimana dijalani pasien.',
            textAlign: TextAlign.center,
          ),
        ),
      );
    }
    final step = steps[frame.index];
    final (:kind, :payload) = splitStim(step.stim);
    final answered = frame.answered;
    switch (kind) {
      case 'pvt':
        return PvtStage(
          state: frame.inGap ? PvtState.wait : PvtState.go,
          label: frame.inGap
              ? 'Menunggu lampu hijau...'
              : answered
              ? 'Pasien menekan · ${step.rtMs ?? '—'} ms'
              : 'KETUK SEKARANG!',
        );
      case 'stroop':
        final inkIdx = stroopChoices.indexWhere(
          (c) => c.$2.toARGB32() == _argb(step.ink),
        );
        final chosen = answered
            ? stroopChoices.indexWhere((c) => c.$1 == step.resp)
            : -1;
        return StroopStage(
          word: payload,
          ink: inkIdx >= 0 ? stroopChoices[inkIdx].$2 : null,
          correctIdx: inkIdx,
          chosenIdx: chosen >= 0 ? chosen : null,
        );
      case 'trail':
        return _trail(step, payload);
      case 'words':
        return RecallWordsStage(words: payload.split('|'));
      case 'math':
        final parts = payload.split('|');
        final all = [
          for (final s in steps)
            if (splitStim(s.stim).kind == 'math') s,
        ];
        return RecallMathStage(
          index: all.indexOf(step),
          total: all.length,
          prompt: parts.first,
          choices: [
            for (final c in (parts.length > 1 ? parts[1] : '').split(','))
              if (int.tryParse(c) != null) int.parse(c),
          ],
          chosen: answered ? int.tryParse(step.resp ?? '') : null,
          correct: step.ok,
        );
      case 'free':
      case 'pick':
        return _recallText(step, kind);
      case 'digits':
        return _digits(step, payload);
      case 'sdmt':
        return SdmtStage(
          symbol: payload,
          pressed: answered ? int.tryParse(step.resp ?? '') : null,
          correct: step.ok,
        );
      default:
        return Padding(
          padding: const EdgeInsets.symmetric(vertical: 30),
          child: Center(
            child: Text(
              payload,
              style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800),
            ),
          ),
        );
    }
  }

  int? _argb(String? hex) {
    if (hex == null) return null;
    var h = hex.substring(1);
    if (h.length == 3) h = h.split('').map((c) => '$c$c').join();
    final v = int.tryParse(h.length == 6 ? 'FF$h' : h, radix: 16);
    return v;
  }

  Widget _trail(ReplayStep step, String target) {
    final upto = steps.take(frame.index + (frame.answered ? 1 : 0));
    final done = upto
        .where((s) => splitStim(s.stim).kind == 'trail' && s.ok == true)
        .length;
    final wrong = frame.answered && step.ok == false ? step.resp : null;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Target berikutnya: $target',
          style: const TextStyle(
            fontWeight: FontWeight.w800,
            color: AppColors.sky600,
          ),
        ),
        const SizedBox(height: 8),
        TrailStage(nodes: nodes, doneCount: done, wrongLabel: wrong),
      ],
    );
  }

  Widget _recallText(ReplayStep step, String kind) {
    ReplayStep? first(String k) {
      for (final s in steps) {
        if (splitStim(s.stim).kind == k) return s;
      }
      return null;
    }

    final pickStep = first('pick');
    final pool = (pickStep == null ? '' : splitStim(pickStep.stim).payload)
        .split('|')
        .where((w) => w.isNotEmpty)
        .toList();
    final free = kind == 'free'
        ? (frame.answered ? _noneIf(step.resp) : '')
        : _noneIf(first('free')?.resp);
    final picked = kind == 'pick' && frame.answered
        ? _noneIf(step.resp).split('|').where((w) => w.isNotEmpty).toList()
        : <String>[];
    return RecallAnswerStage(freeText: free, pool: pool, picked: picked);
  }

  Widget _digits(ReplayStep step, String payload) {
    final parts = payload.split('|');
    final digits = (parts.length > 1 ? parts[1] : '')
        .split(' ')
        .where((d) => d.isNotEmpty)
        .toList();
    final shown = frame.sinceStimMs ~/ _digitShowMs;
    if (shown < digits.length) {
      return DigitShowStage(
        digit: frame.sinceStimMs % _digitShowMs < 800 ? digits[shown] : '',
      );
    }
    final typed = frame.answered && step.resp != 'Kosong'
        ? (step.resp ?? '')
        : '';
    return DigitPadStage(
      value: typed,
      correct: frame.answered ? step.ok : null,
    );
  }
}

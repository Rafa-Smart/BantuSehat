import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import '../../../domain/services/early_detection/replay_sheet.dart';

Color? _inkColor(String? hex) {
  if (hex == null) return null;
  var h = hex.substring(1);
  if (h.length == 3) h = h.split('').map((c) => '$c$c').join();
  final value = int.tryParse(h.length == 6 ? 'FF$h' : h, radix: 16);
  return value == null ? null : Color(value);
}

/// Memutar ulang tes dari data kejadian: stimulus tampil, jawaban pasien muncul sesuai waktu reaksi nyata.
class SoapReplayPlayer extends StatefulWidget {
  const SoapReplayPlayer({super.key, required this.section});

  final SoapAnswerSectionEntity section;

  @override
  State<SoapReplayPlayer> createState() => _SoapReplayPlayerState();
}

class _SoapReplayPlayerState extends State<SoapReplayPlayer> {
  late final List<ReplayStep> _steps = parseReplaySteps(widget.section.rows);
  late final List<ReplayMoment> _timeline = replayTimeline(_steps);
  late final int _endMs =
      (_timeline.isEmpty ? 0 : _timeline.last.respAtMs) + 400;
  final Stopwatch _watch = Stopwatch();
  Timer? _timer;
  int? _clock;
  bool _playing = false;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _play() {
    _timer?.cancel();
    _watch
      ..reset()
      ..start();
    setState(() {
      _clock = 0;
      _playing = true;
    });
    _timer = Timer.periodic(const Duration(milliseconds: 60), (t) {
      final elapsed = _watch.elapsedMilliseconds;
      if (elapsed >= _endMs) {
        t.cancel();
        if (mounted) {
          setState(() {
            _clock = _endMs;
            _playing = false;
          });
        }
      } else if (mounted) {
        setState(() => _clock = elapsed);
      }
    });
  }

  int get _index {
    final clock = _clock;
    if (clock == null) return -1;
    var index = -1;
    for (var i = 0; i < _timeline.length; i++) {
      if (_timeline[i].stimAtMs <= clock) index = i;
    }
    return index;
  }

  @override
  Widget build(BuildContext context) {
    final index = _index;
    final step = index >= 0 ? _steps[index] : null;
    final answered = step != null && _clock! >= _timeline[index].respAtMs;
    return Container(
      key: const Key('soap-replay-player'),
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.sky100.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Putar ulang tes (${_steps.length} langkah)',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              OutlinedButton.icon(
                onPressed: _play,
                icon: Icon(
                  _playing ? Icons.replay_rounded : Icons.play_arrow_rounded,
                  size: 18,
                ),
                label: Text(_playing ? 'Ulangi' : 'Putar'),
              ),
            ],
          ),
          _stage(step, answered),
          if (index >= 0)
            Center(
              child: Text(
                'Langkah ${index + 1} dari ${_steps.length}',
                style: AppTypography.caption,
              ),
            ),
          Theme(
            data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
            child: ExpansionTile(
              tilePadding: EdgeInsets.zero,
              childrenPadding: EdgeInsets.zero,
              title: Text(
                'Daftar langkah',
                style: AppTypography.caption.copyWith(
                  color: AppColors.sky600,
                  fontWeight: FontWeight.w800,
                ),
              ),
              children: [for (final s in _steps) _stepLine(s)],
            ),
          ),
        ],
      ),
    );
  }

  Widget _stage(ReplayStep? step, bool answered) {
    if (step == null) {
      return const Padding(
        padding: EdgeInsets.symmetric(vertical: 24),
        child: Center(
          child: Text(
            'Tekan Putar untuk melihat tes sebagaimana dijalani pasien.',
          ),
        ),
      );
    }
    final detail = [
      step.resp ?? '—',
      if (step.rtMs != null) '${step.rtMs} ms',
      if (step.ok != null) step.ok! ? 'Benar' : 'Salah',
    ].join(' · ');
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 16),
      child: Column(
        children: [
          Text(
            step.stim,
            textAlign: TextAlign.center,
            style: TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w800,
              color: _inkColor(step.ink),
            ),
          ),
          const SizedBox(height: 8),
          SizedBox(
            height: 24,
            child: answered
                ? Text(
                    detail,
                    style: AppTypography.bodySmall.copyWith(
                      fontWeight: FontWeight.w700,
                      color: step.ok == null
                          ? null
                          : step.ok!
                          ? AppColors.triageGreen
                          : AppColors.rose500,
                    ),
                  )
                : null,
          ),
        ],
      ),
    );
  }

  Widget _stepLine(ReplayStep s) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 2),
    child: Text(
      '${s.stim} → ${s.resp ?? '—'}'
      '${s.rtMs == null ? '' : ' (${s.rtMs} ms)'}'
      '${s.ok == null
          ? ''
          : s.ok!
          ? ' · Benar'
          : ' · Salah'}',
      style: AppTypography.caption.copyWith(color: _inkColor(s.ink)),
    ),
  );
}

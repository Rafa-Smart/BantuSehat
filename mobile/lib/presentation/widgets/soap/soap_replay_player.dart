import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/soap_entity.dart';
import '../../../domain/services/early_detection/replay_sheet.dart';
import 'soap_replay_stage.dart';

const _labels = <String, String Function(String)>{
  'stroop': _kata,
  'trail': _ketuk,
  'sdmt': _simbol,
  'words': _hafal,
  'digits': _urutan,
};

String _kata(String p) => 'Kata $p';
String _ketuk(String p) => 'Ketuk titik $p';
String _simbol(String p) => 'Simbol $p';
String _hafal(String p) => 'Hafalkan: ${p.replaceAll('|', ', ')}';
String _urutan(String p) {
  final parts = p.split('|');
  return 'Urutan ${parts.first}: ${parts.length > 1 ? parts[1] : ''}';
}

String _plain(ReplayStep s) {
  final (:kind, :payload) = splitStim(s.stim);
  return switch (kind) {
    'pvt' => 'Lampu hijau muncul',
    'math' => payload.split('|').first,
    'free' => 'Kata yang diingat sendiri',
    'pick' => 'Kenali kembali dari daftar kata',
    _ => _labels[kind]?.call(payload) ?? payload,
  };
}

/// Rekaman tes: kartu tes yang sama dengan yang dilihat pasien, dimainkan ulang dari data jawabannya (bukan video).
class SoapReplayPlayer extends StatefulWidget {
  const SoapReplayPlayer({super.key, required this.section});

  final SoapAnswerSectionEntity section;

  @override
  State<SoapReplayPlayer> createState() => _SoapReplayPlayerState();
}

class _SoapReplayPlayerState extends State<SoapReplayPlayer> {
  late final _parsed = splitReplay(parseReplaySteps(widget.section.rows));
  late final List<ReplayMoment> _timeline = replayTimeline(_parsed.steps);
  late final int _endMs =
      (_timeline.isEmpty ? 0 : _timeline.last.respAtMs) + 600;
  final Stopwatch _watch = Stopwatch();
  Timer? _timer;
  int _base = 0;
  int _clock = 0;
  bool _playing = false;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _run(int from) {
    _timer?.cancel();
    _base = from;
    _watch
      ..reset()
      ..start();
    setState(() => _playing = true);
    _timer = Timer.periodic(const Duration(milliseconds: 50), (t) {
      final next = _base + _watch.elapsedMilliseconds;
      if (!mounted) return t.cancel();
      if (next >= _endMs) {
        t.cancel();
        setState(() {
          _clock = _endMs;
          _playing = false;
        });
      } else {
        setState(() => _clock = next);
      }
    });
  }

  void _pause() {
    _timer?.cancel();
    setState(() => _playing = false);
  }

  void _seek(int ms) {
    setState(() => _clock = ms);
    if (_playing) _run(ms);
  }

  @override
  Widget build(BuildContext context) {
    final steps = _parsed.steps;
    final frame = frameAt(_timeline, _clock);
    final current = frame.index >= 0 ? steps[frame.index] : null;
    return Container(
      key: const Key('soap-replay-player'),
      margin: const EdgeInsets.only(top: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.sky100.withValues(alpha: 0.4),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Rekaman tes · ${steps.length} langkah',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              OutlinedButton.icon(
                onPressed: _playing
                    ? _pause
                    : () => _run(_clock >= _endMs ? 0 : _clock),
                icon: Icon(
                  _playing ? Icons.pause_rounded : Icons.play_arrow_rounded,
                  size: 18,
                ),
                label: Text(_playing ? 'Jeda' : 'Putar'),
              ),
              IconButton(
                tooltip: 'Dari awal',
                onPressed: () {
                  setState(() => _clock = 0);
                  _run(0);
                },
                icon: const Icon(Icons.replay_rounded),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ReplayStage(steps: steps, nodes: _parsed.nodes, frame: frame),
          if (current != null && frame.answered) ...[
            const SizedBox(height: 10),
            _answer(current),
          ],
          Slider(
            value: _clock.clamp(0, _endMs).toDouble(),
            max: _endMs.toDouble(),
            onChanged: (v) => _seek(v.round()),
          ),
          if (frame.index >= 0)
            Center(
              child: Text(
                'Langkah ${frame.index + 1} dari ${steps.length}',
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
              children: [
                for (var i = 0; i < steps.length; i++)
                  Padding(
                    padding: const EdgeInsets.symmetric(vertical: 2),
                    child: Text(
                      '${i + 1}. ${_plain(steps[i])} → ${(steps[i].resp ?? '—').replaceAll('|', ', ')}'
                      '${steps[i].rtMs == null ? '' : ' (${steps[i].rtMs} ms)'}'
                      '${steps[i].ok == null
                          ? ''
                          : steps[i].ok!
                          ? ' · Benar'
                          : ' · Salah'}',
                      style: AppTypography.caption,
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _answer(ReplayStep s) {
    final color = s.ok == null
        ? AppColors.navy800
        : s.ok!
        ? AppColors.triageGreen
        : AppColors.rose600;
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.sky200),
      ),
      child: Text(
        'Jawaban pasien: ${(s.resp ?? '—').replaceAll('|', ', ')}'
        '${s.rtMs == null ? '' : ' · ${s.rtMs} ms'}'
        '${s.ok == null
            ? ''
            : s.ok!
            ? ' · Benar'
            : ' · Salah'}',
        textAlign: TextAlign.center,
        style: AppTypography.bodySmall.copyWith(
          fontWeight: FontWeight.w700,
          color: color,
        ),
      ),
    );
  }
}

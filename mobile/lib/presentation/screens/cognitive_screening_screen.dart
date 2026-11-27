import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/cognitive_screening_service.dart';
import '../state/healty_app_state.dart';

enum CognitiveTaskType {
  reaction,
  recall,
  trail,
  tmtB,
  stroop,
  digitSpan,
  sdmt,
  clockDrawing,
}

/// Skrining & latihan kognitif non-diagnostik.
class CognitiveScreeningScreen extends StatefulWidget {
  final HealtyAppState appState;

  const CognitiveScreeningScreen({super.key, required this.appState});

  @override
  State<CognitiveScreeningScreen> createState() => _CognitiveScreeningScreenState();
}

class _CognitiveScreeningScreenState extends State<CognitiveScreeningScreen> {
  CognitiveTaskType _selectedTask = CognitiveTaskType.reaction;
  bool _ageConfirmed = false;
  bool _saving = false;
  String? _saveError;
  String? _summaryText;
  List<HealthMeasurementEntity> _history = const [];
  final Random _rng = Random();

  // Reaction task state
  static const int _reactionTrialsTarget = 5;
  bool _reactionActive = false;
  bool _reactionReady = false;
  bool _reactionTooEarly = false;
  DateTime? _stimulusAt;
  Timer? _reactionTimer;
  final List<int> _reactionSamples = [];

  // Recall task state
  static const _targetWords = ['Meja', 'Melati', 'Sepeda'];
  static const _distractorOptions = ['Meja', 'Buku', 'Melati', 'Awan', 'Sepeda', 'Lampu'];
  int _recallStep = 0; // 0 idle, 1 memorize, 2 distract, 3 pick
  final Set<String> _pickedWords = {};

  // Trail A task state
  static const int _trailCount = 8;
  bool _trailActive = false;
  int _trailNext = 1;
  int _trailErrors = 0;
  DateTime? _trailStartAt;
  List<int> _trailOrder = const [1, 2, 3, 4, 5, 6, 7, 8];

  // TMT-B task state (1-A-2-B-3-C-4-D)
  bool _tmtBActive = false;
  int _tmtBIdx = 0;
  int _tmtBErrors = 0;
  DateTime? _tmtBStartAt;
  List<String> _tmtBOrder = List<String>.from(tmtBSequence);

  // Stroop task state
  static const _stroopColors = <(String label, Color color)>[
    ('MERAH', Color(0xFFDC2626)),
    ('HIJAU', Color(0xFF16A34A)),
    ('BIRU', Color(0xFF2563EB)),
    ('KUNING', Color(0xFFCA8A04)),
  ];
  bool _stroopActive = false;
  int _stroopTrialIdx = 0;
  int _stroopWordIdx = 0;
  int _stroopInkIdx = 0;
  DateTime? _stroopShownAt;
  final List<int> _stroopCongRts = [];
  final List<int> _stroopIncongRts = [];
  int _stroopCorrect = 0;

  // Digit Span state
  bool _digitActive = false;
  bool _digitBackward = false;
  bool _digitShowing = false;
  int _digitLen = 3;
  int _digitMaxForward = 0;
  int _digitMaxBackward = 0;
  String _digitSequence = '';
  String _digitInput = '';

  // SDMT state
  static const _sdmtSymbols = ['▲', '●', '■', '◆', '★', '✚'];
  bool _sdmtActive = false;
  int _sdmtRemainingSec = 60;
  int _sdmtCurrentSymIdx = 0;
  int _sdmtCorrect = 0;
  int _sdmtAttempts = 0;
  Timer? _sdmtTimer;

  // Clock Drawing state
  final List<List<Offset>> _clockStrokes = [];
  DateTime? _clockStartAt;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _reactionTimer?.cancel();
    _sdmtTimer?.cancel();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'cognitive_screening',
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  Future<void> _saveCognitiveResult(Map<String, dynamic> result, String summary) async {
    setState(() {
      _summaryText = summary;
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: 'cog-${DateTime.now().microsecondsSinceEpoch}',
          instrumentId: 'cognitive_screening',
          sourceType: 'cognitive_task_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'cognitive-non-diagnostic-0.1',
          algorithmVersion: 'cognitive-screen-0.1',
          result: result,
          metadata: const {'platform': 'android', 'age_band': 'adult_18_plus'},
        ),
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) setState(() => _saveError = e.toString().replaceFirst('Exception: ', ''));
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  // --- Reaction Time ---
  void _startReaction() {
    _reactionTimer?.cancel();
    setState(() {
      _reactionActive = true;
      _reactionReady = false;
      _reactionTooEarly = false;
      _reactionSamples.clear();
      _summaryText = null;
      _saveError = null;
    });
    _scheduleNextStimulus();
  }

  void _scheduleNextStimulus() {
    _reactionTimer?.cancel();
    final delayMs = 1000 + Random().nextInt(1500);
    setState(() {
      _reactionReady = false;
      _reactionTooEarly = false;
    });
    _reactionTimer = Timer(Duration(milliseconds: delayMs), () {
      if (!mounted || !_reactionActive) return;
      setState(() {
        _reactionReady = true;
        _stimulusAt = DateTime.now();
      });
    });
  }

  Future<void> _tapReactionPad() async {
    if (!_reactionActive) return;
    if (!_reactionReady) {
      setState(() => _reactionTooEarly = true);
      _scheduleNextStimulus();
      return;
    }
    final elapsed = DateTime.now().difference(_stimulusAt!).inMilliseconds.clamp(100, 3000);
    _reactionSamples.add(elapsed);
    if (_reactionSamples.length < _reactionTrialsTarget) {
      _scheduleNextStimulus();
      return;
    }
    _reactionTimer?.cancel();
    final median = computeMedianMs(_reactionSamples);
    final lapses = countReactionLapses(_reactionSamples);
    setState(() {
      _reactionActive = false;
      _reactionReady = false;
    });
    await _saveCognitiveResult(
      {
        'task': 'reaction',
        'median_ms': median,
        'lapses': lapses,
        'trials': _reactionSamples.length,
      },
      summarizeReaction(median, lapses, _reactionSamples.length),
    );
  }

  // --- Word Recall ---
  void _startRecall() {
    setState(() {
      _recallStep = 1;
      _pickedWords.clear();
      _summaryText = null;
      _saveError = null;
    });
  }

  Future<void> _submitRecall() async {
    final recalled = _pickedWords.where((w) => _targetWords.contains(w)).length;
    setState(() => _recallStep = 0);
    await _saveCognitiveResult(
      {
        'task': 'recall',
        'words_total': _targetWords.length,
        'words_recalled': recalled,
      },
      summarizeRecall(recalled, _targetWords.length),
    );
  }

  // --- Simple Trail Making ---
  void _startTrail() {
    final items = List<int>.generate(_trailCount, (i) => i + 1)..shuffle(Random());
    setState(() {
      _trailOrder = items;
      _trailActive = true;
      _trailNext = 1;
      _trailErrors = 0;
      _trailStartAt = DateTime.now();
      _summaryText = null;
      _saveError = null;
    });
  }

  Future<void> _tapTrailNumber(int n) async {
    if (!_trailActive) return;
    if (n != _trailNext) {
      setState(() => _trailErrors += 1);
      return;
    }
    if (_trailNext < _trailCount) {
      setState(() => _trailNext += 1);
      return;
    }
    final elapsed = DateTime.now().difference(_trailStartAt!).inMilliseconds.clamp(1000, 600000);
    setState(() => _trailActive = false);
    await _saveCognitiveResult(
      {
        'task': 'trail',
        'completion_ms': elapsed,
        'errors': _trailErrors,
      },
      summarizeTrail(elapsed, _trailErrors),
    );
  }

  // --- TMT-B (1-A-2-B-3-C-4-D) ---
  void _startTmtB() {
    final items = List<String>.from(tmtBSequence)..shuffle(_rng);
    setState(() {
      _tmtBOrder = items;
      _tmtBActive = true;
      _tmtBIdx = 0;
      _tmtBErrors = 0;
      _tmtBStartAt = DateTime.now();
      _summaryText = null;
      _saveError = null;
    });
  }

  Future<void> _tapTmtBItem(String item) async {
    if (!_tmtBActive) return;
    if (item != tmtBSequence[_tmtBIdx]) {
      setState(() => _tmtBErrors += 1);
      return;
    }
    if (_tmtBIdx + 1 < tmtBSequence.length) {
      setState(() => _tmtBIdx += 1);
      return;
    }
    final elapsed = DateTime.now()
        .difference(_tmtBStartAt!)
        .inMilliseconds
        .clamp(1000, 600000);
    setState(() => _tmtBActive = false);
    await _saveCognitiveResult(
      {
        'task': 'tmt_b',
        'completion_ms': elapsed,
        'errors': _tmtBErrors,
      },
      summarizeTmtB(elapsed, _tmtBErrors),
    );
  }

  // --- Stroop ---
  void _startStroop() {
    setState(() {
      _stroopActive = true;
      _stroopTrialIdx = 0;
      _stroopCongRts.clear();
      _stroopIncongRts.clear();
      _stroopCorrect = 0;
      _summaryText = null;
      _saveError = null;
      _nextStroopTrial();
    });
  }

  void _nextStroopTrial() {
    _stroopWordIdx = _rng.nextInt(_stroopColors.length);
    final isIncongruent = _stroopTrialIdx.isOdd;
    _stroopInkIdx = isIncongruent
        ? (_stroopWordIdx + 1 + _rng.nextInt(_stroopColors.length - 1)) %
            _stroopColors.length
        : _stroopWordIdx;
    _stroopShownAt = DateTime.now();
  }

  Future<void> _answerStroop(int chosenIdx) async {
    if (!_stroopActive) return;
    final rt = DateTime.now()
        .difference(_stroopShownAt ?? DateTime.now())
        .inMilliseconds
        .clamp(100, 5000);
    final isCongruent = _stroopWordIdx == _stroopInkIdx;
    if (chosenIdx == _stroopInkIdx) {
      _stroopCorrect += 1;
      if (isCongruent) {
        _stroopCongRts.add(rt);
      } else {
        _stroopIncongRts.add(rt);
      }
    }
    if (_stroopTrialIdx + 1 < 8) {
      setState(() {
        _stroopTrialIdx += 1;
        _nextStroopTrial();
      });
      return;
    }
    setState(() => _stroopActive = false);
    final summary = summarizeStroop(
      congruentRtsMs: _stroopCongRts.isEmpty ? [450] : _stroopCongRts,
      incongruentRtsMs: _stroopIncongRts.isEmpty ? [600] : _stroopIncongRts,
      correctCount: _stroopCorrect,
      totalTrials: 8,
    );
    await _saveCognitiveResult(
      {
        'task': 'stroop',
        'congruent_median_ms': summary.congruentMedianMs,
        'incongruent_median_ms': summary.incongruentMedianMs,
        'accuracy_pct': summary.accuracyPct,
      },
      'Stroop: kongruen ${summary.congruentMedianMs} ms, inkongruen ${summary.incongruentMedianMs} ms, akurasi ${summary.accuracyPct}%.',
    );
  }

  // --- Digit Span ---
  void _startDigitSpan() {
    setState(() {
      _digitActive = true;
      _digitBackward = false;
      _digitLen = 3;
      _digitMaxForward = 0;
      _digitMaxBackward = 0;
      _summaryText = null;
      _saveError = null;
      _generateDigitTrial();
    });
  }

  void _generateDigitTrial() {
    final buf = StringBuffer();
    for (var i = 0; i < _digitLen; i++) {
      buf.write(_rng.nextInt(10));
    }
    _digitSequence = buf.toString();
    _digitInput = '';
    _digitShowing = true;
    Future.delayed(const Duration(milliseconds: 1800), () {
      if (!mounted || !_digitActive) return;
      setState(() => _digitShowing = false);
    });
  }

  Future<void> _submitDigitSpan() async {
    if (!_digitActive) return;
    final expected = _digitBackward
        ? _digitSequence.split('').reversed.join()
        : _digitSequence;
    final ok = _digitInput.trim() == expected;
    if (!_digitBackward) {
      if (ok) {
        _digitMaxForward = _digitLen;
        if (_digitLen < 6) {
          setState(() {
            _digitLen += 1;
            _generateDigitTrial();
          });
          return;
        }
      }
      setState(() {
        _digitBackward = true;
        _digitLen = 2;
        _generateDigitTrial();
      });
      return;
    }

    if (ok) {
      _digitMaxBackward = _digitLen;
      if (_digitLen < 5) {
        setState(() {
          _digitLen += 1;
          _generateDigitTrial();
        });
        return;
      }
    }
    setState(() => _digitActive = false);
    await _saveCognitiveResult(
      {
        'task': 'digit_span',
        'max_forward': _digitMaxForward,
        'max_backward': _digitMaxBackward,
      },
      'Digit Span: maju $_digitMaxForward digit, mundur $_digitMaxBackward digit.',
    );
  }

  // --- SDMT ---
  void _startSdmt() {
    _sdmtTimer?.cancel();
    setState(() {
      _sdmtActive = true;
      _sdmtRemainingSec = 60;
      _sdmtCorrect = 0;
      _sdmtAttempts = 0;
      _sdmtCurrentSymIdx = _rng.nextInt(_sdmtSymbols.length);
      _summaryText = null;
      _saveError = null;
    });
    _sdmtTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_sdmtRemainingSec <= 1) {
        t.cancel();
        _finishSdmt();
      } else {
        setState(() => _sdmtRemainingSec -= 1);
      }
    });
  }

  void _tapSdmtDigit(int digit) {
    if (!_sdmtActive) return;
    setState(() {
      _sdmtAttempts += 1;
      if (digit == _sdmtCurrentSymIdx + 1) {
        _sdmtCorrect += 1;
      }
      _sdmtCurrentSymIdx = _rng.nextInt(_sdmtSymbols.length);
    });
  }

  Future<void> _finishSdmt() async {
    _sdmtTimer?.cancel();
    setState(() => _sdmtActive = false);
    await _saveCognitiveResult(
      {
        'task': 'sdmt',
        'correct_count': _sdmtCorrect,
        'attempts': _sdmtAttempts,
      },
      'SDMT (60s): $_sdmtCorrect benar dari $_sdmtAttempts percobaan.',
    );
  }

  // --- Clock Drawing ---
  Future<void> _saveClockDrawing() async {
    if (_clockStrokes.isEmpty) return;
    final elapsed = _clockStartAt == null
        ? 5000
        : DateTime.now()
            .difference(_clockStartAt!)
            .inMilliseconds
            .clamp(1000, 600000);
    await _saveCognitiveResult(
      {
        'task': 'clock_drawing',
        'stroke_count': _clockStrokes.length,
        'completion_ms': elapsed,
      },
      'Menggambar jam (${_clockStrokes.length} goresan dalam ${(elapsed / 1000).toStringAsFixed(1)}s).',
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Pemantauan Kognitif (Non-Diagnostik)')),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Latihan & Pemantauan Kognitif', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Berisi tugas waktu reaksi, mengingat 3 kata, dan urutan angka 1–8. '
                  'Bukan instrumen Mini-Cog, bukan alat diagnosis demensia atau gangguan kognitif, dan ditujukan untuk dewasa ≥18 tahun.',
                  style: AppTypography.bodyMedium,
                ),
                const SizedBox(height: 8),
                CheckboxListTile(
                  contentPadding: EdgeInsets.zero,
                  value: _ageConfirmed,
                  onChanged: (v) => setState(() => _ageConfirmed = v ?? false),
                  title: const Text('Saya berusia ≥18 tahun dan memahami ini bukan alat diagnosis'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Waktu Reaksi'),
                selected: _selectedTask == CognitiveTaskType.reaction,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.reaction),
              ),
              ChoiceChip(
                label: const Text('Ingat 3 Kata'),
                selected: _selectedTask == CognitiveTaskType.recall,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.recall),
              ),
              ChoiceChip(
                label: const Text('Urutan 1–8'),
                selected: _selectedTask == CognitiveTaskType.trail,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.trail),
              ),
              ChoiceChip(
                label: const Text('TMT-B (1-A-2-B)'),
                selected: _selectedTask == CognitiveTaskType.tmtB,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.tmtB),
              ),
              ChoiceChip(
                label: const Text('Stroop'),
                selected: _selectedTask == CognitiveTaskType.stroop,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.stroop),
              ),
              ChoiceChip(
                label: const Text('Digit Span'),
                selected: _selectedTask == CognitiveTaskType.digitSpan,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.digitSpan),
              ),
              ChoiceChip(
                label: const Text('SDMT (60s)'),
                selected: _selectedTask == CognitiveTaskType.sdmt,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.sdmt),
              ),
              ChoiceChip(
                label: const Text('Gambar Jam'),
                selected: _selectedTask == CognitiveTaskType.clockDrawing,
                onSelected: (_) => setState(() => _selectedTask = CognitiveTaskType.clockDrawing),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (_selectedTask == CognitiveTaskType.reaction)
            FrostedGlassCard(
              child: Column(
                children: [
                  Text('Tugas Waktu Reaksi ($_reactionTrialsTarget percobaan)', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (!_reactionActive)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startReaction : null,
                      child: const Text('Mulai Tugas Reaksi'),
                    )
                  else ...[
                    Text(
                      'Percobaan ${_reactionSamples.length + 1}/$_reactionTrialsTarget',
                      style: AppTypography.caption,
                    ),
                    if (_reactionTooEarly)
                      Text('Terlalu cepat! Tunggu kotak berubah hijau.',
                          style: AppTypography.caption.copyWith(color: AppColors.triageRed)),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      height: 120,
                      child: FilledButton(
                        style: FilledButton.styleFrom(
                          backgroundColor: _reactionReady ? Colors.green.shade600 : AppColors.navy800,
                        ),
                        onPressed: _tapReactionPad,
                        child: Text(_reactionReady ? 'KETUK SEKARANG!' : 'Tunggu warna hijau...'),
                      ),
                    ),
                  ],
                ],
              ),
            )
          else if (_selectedTask == CognitiveTaskType.recall)
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Tugas Mengingat 3 Kata', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (_recallStep == 0)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startRecall : null,
                      child: const Text('Mulai Tugas Ingat Kata'),
                    )
                  else if (_recallStep == 1) ...[
                    Text('Hafalkan 3 kata berikut:', style: AppTypography.bodyMedium),
                    const SizedBox(height: 8),
                    Text(_targetWords.join('  ·  '), style: AppTypography.titleMedium),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: () => setState(() => _recallStep = 2),
                      child: const Text('Sudah Hafal, Lanjut'),
                    ),
                  ] else if (_recallStep == 2) ...[
                    Text('Pengalih perhatian singkat: hitung mundur 20 − 7 = ?', style: AppTypography.bodyMedium),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      children: [
                        for (final ans in [11, 13, 15])
                          OutlinedButton(
                            onPressed: () => setState(() => _recallStep = 3),
                            child: Text('$ans'),
                          ),
                      ],
                    ),
                  ] else ...[
                    Text('Pilih 3 kata yang tadi Anda hafalkan:', style: AppTypography.bodyMedium),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (final w in _distractorOptions)
                          FilterChip(
                            label: Text(w),
                            selected: _pickedWords.contains(w),
                            onSelected: (sel) => setState(() {
                              if (sel && _pickedWords.length < 3) {
                                _pickedWords.add(w);
                              } else {
                                _pickedWords.remove(w);
                              }
                            }),
                          ),
                      ],
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: _pickedWords.length == 3 ? _submitRecall : null,
                      child: const Text('Simpan Jawaban Kata'),
                    ),
                  ],
                ],
              ),
            )
          else if (_selectedTask == CognitiveTaskType.trail)
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Tugas Urutan Angka 1–8', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (!_trailActive)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startTrail : null,
                      child: const Text('Mulai Urutan 1–8'),
                    )
                  else ...[
                    Text('Ketuk berurutan mulai dari $_trailNext (salah: $_trailErrors)',
                        style: AppTypography.caption),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final n in _trailOrder)
                          OutlinedButton(
                            onPressed: n < _trailNext ? null : () => _tapTrailNumber(n),
                            child: Text('$n'),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            )
          else if (_selectedTask == CognitiveTaskType.tmtB)
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Trail Making Part B (1-A-2-B-3-C-4-D)',
                      style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (!_tmtBActive)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startTmtB : null,
                      child: const Text('Mulai TMT-B'),
                    )
                  else ...[
                    Text(
                      'Ketuk bergantian: target berikutnya ${tmtBSequence[_tmtBIdx]} (salah: $_tmtBErrors)',
                      style: AppTypography.caption,
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 10,
                      runSpacing: 10,
                      children: [
                        for (final item in _tmtBOrder)
                          OutlinedButton(
                            onPressed: tmtBSequence.indexOf(item) < _tmtBIdx
                                ? null
                                : () => _tapTmtBItem(item),
                            child: Text(item),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            )
          else if (_selectedTask == CognitiveTaskType.stroop)
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Tes Stroop (Warna Tinta, Bukan Teks)',
                      style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (!_stroopActive)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startStroop : null,
                      child: const Text('Mulai Tes Stroop'),
                    )
                  else ...[
                    Text('Percobaan ${_stroopTrialIdx + 1}/8 · Pilih WARNA TINTA:',
                        style: AppTypography.caption),
                    const SizedBox(height: 16),
                    Center(
                      child: Text(
                        _stroopColors[_stroopWordIdx].$1,
                        style: TextStyle(
                          fontSize: 34,
                          fontWeight: FontWeight.w800,
                          color: _stroopColors[_stroopInkIdx].$2,
                        ),
                      ),
                    ),
                    const SizedBox(height: 16),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (var i = 0; i < _stroopColors.length; i++)
                          OutlinedButton(
                            onPressed: () => _answerStroop(i),
                            child: Text(_stroopColors[i].$1),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            )
          else if (_selectedTask == CognitiveTaskType.digitSpan)
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Digit Span (Maju & Mundur)',
                      style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (!_digitActive)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startDigitSpan : null,
                      child: const Text('Mulai Digit Span'),
                    )
                  else if (_digitShowing) ...[
                    Text(
                      _digitBackward
                          ? 'Hafalkan & balik urutannya:'
                          : 'Hafalkan urutan angka:',
                      style: AppTypography.caption,
                    ),
                    const SizedBox(height: 12),
                    Center(
                      child: Text(
                        _digitSequence,
                        style: const TextStyle(
                            fontSize: 30,
                            fontWeight: FontWeight.w700,
                            letterSpacing: 6),
                      ),
                    ),
                  ] else ...[
                    Text(
                      _digitBackward
                          ? 'Ketik angka secara TERBALIK:'
                          : 'Ketik angka sesuai urutan:',
                      style: AppTypography.caption,
                    ),
                    const SizedBox(height: 8),
                    TextFormField(
                      keyboardType: TextInputType.number,
                      onChanged: (v) => _digitInput = v,
                      decoration: const InputDecoration(
                        border: OutlineInputBorder(),
                        hintText: 'Masukkan angka...',
                      ),
                    ),
                    const SizedBox(height: 12),
                    FilledButton(
                      onPressed: _submitDigitSpan,
                      child: const Text('Kirim Jawaban'),
                    ),
                  ],
                ],
              ),
            )
          else if (_selectedTask == CognitiveTaskType.sdmt)
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Symbol-Digit Modalities Test (60s)',
                      style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 10,
                    runSpacing: 6,
                    children: [
                      for (var i = 0; i < _sdmtSymbols.length; i++)
                        Chip(label: Text('${_sdmtSymbols[i]} = ${i + 1}')),
                    ],
                  ),
                  const SizedBox(height: 12),
                  if (!_sdmtActive)
                    FilledButton(
                      onPressed: _ageConfirmed ? _startSdmt : null,
                      child: const Text('Mulai SDMT (60 Detik)'),
                    )
                  else ...[
                    Text(
                      'Sisa waktu: ${_sdmtRemainingSec}s · Benar: $_sdmtCorrect/$_sdmtAttempts',
                      style: AppTypography.caption,
                    ),
                    const SizedBox(height: 12),
                    Center(
                      child: Text(
                        _sdmtSymbols[_sdmtCurrentSymIdx],
                        style: const TextStyle(fontSize: 44),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        for (var d = 1; d <= _sdmtSymbols.length; d++)
                          OutlinedButton(
                            onPressed: () => _tapSdmtDigit(d),
                            child: Text('$d'),
                          ),
                      ],
                    ),
                  ],
                ],
              ),
            )
          else
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text('Menggambar Jam (Pukul 11:10)',
                      style: AppTypography.titleMedium),
                  const SizedBox(height: 6),
                  Text(
                    'Gambar lingkaran jam, angka, dan jarum menunjukkan pukul 11:10.',
                    style: AppTypography.caption,
                  ),
                  const SizedBox(height: 12),
                  Center(
                    child: GestureDetector(
                      onPanStart: (d) {
                        setState(() {
                          _clockStartAt ??= DateTime.now();
                          _clockStrokes.add([d.localPosition]);
                        });
                      },
                      onPanUpdate: (d) {
                        setState(() {
                          if (_clockStrokes.isNotEmpty) {
                            _clockStrokes.last.add(d.localPosition);
                          }
                        });
                      },
                      child: Container(
                        width: 240,
                        height: 240,
                        decoration: BoxDecoration(
                          color: Colors.white,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: Colors.grey.shade300),
                        ),
                        child: CustomPaint(
                          painter: _ClockPainter(strokes: _clockStrokes),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton(
                          onPressed: () => setState(() {
                            _clockStrokes.clear();
                            _clockStartAt = null;
                          }),
                          child: const Text('Hapus'),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: FilledButton(
                          onPressed: _ageConfirmed && _clockStrokes.isNotEmpty
                              ? _saveClockDrawing
                              : null,
                          child: const Text('Simpan Gambar Jam'),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          if (_summaryText != null) ...[
            const SizedBox(height: 16),
            FrostedGlassCard(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Ringkasan Tugas Kognitif', style: AppTypography.titleMedium),
                  const SizedBox(height: 6),
                  Text(_summaryText!, style: AppTypography.bodyMedium),
                  const SizedBox(height: 8),
                  Text(
                    _saving
                        ? 'Menyimpan hasil...'
                        : (_saveError ?? 'Tersimpan ke riwayat pengukuran akun.'),
                    style: AppTypography.caption.copyWith(
                      color: _saveError != null ? AppColors.triageRed : AppColors.textMuted,
                    ),
                  ),
                ],
              ),
            ),
          ],
          const SizedBox(height: 20),
          FrostedGlassCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Riwayat Tugas Kognitif', style: AppTypography.titleMedium),
                const SizedBox(height: 8),
                if (_history.isEmpty)
                  Text('Belum ada riwayat tugas kognitif.', style: AppTypography.caption)
                else
                  for (final item in _history.take(5))
                    ListTile(
                      contentPadding: EdgeInsets.zero,
                      title: Text('Tugas: ${item.result['task'] ?? '-'}', style: AppTypography.bodyMedium),
                      subtitle: Text(
                        item.measuredAt.toLocal().toString().substring(0, 16),
                        style: AppTypography.caption,
                      ),
                      trailing: IconButton(
                        tooltip: 'Hapus riwayat',
                        icon: const Icon(Icons.delete_outline_rounded),
                        onPressed: () async {
                          await widget.appState.deleteHealthMeasurement(item.id);
                          await _loadHistory();
                        },
                      ),
                    ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ClockPainter extends CustomPainter {
  final List<List<Offset>> strokes;

  _ClockPainter({required this.strokes});

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AppColors.navy800
      ..strokeWidth = 3.0
      ..strokeCap = StrokeCap.round
      ..style = PaintingStyle.stroke;

    for (final stroke in strokes) {
      if (stroke.length < 2) continue;
      final path = Path()..moveTo(stroke.first.dx, stroke.first.dy);
      for (var i = 1; i < stroke.length; i++) {
        path.lineTo(stroke[i].dx, stroke[i].dy);
      }
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _ClockPainter oldDelegate) => true;
}


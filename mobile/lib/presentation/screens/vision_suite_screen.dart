import 'dart:async';
import 'dart:math';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/vision_suite_service.dart';
import '../state/healty_app_state.dart';

enum VisionSubTest {
  contrast,
  amsler,
  jaeger,
  duochrome,
  visualField,
}

class VisionSuiteScreen extends StatefulWidget {
  final HealtyAppState appState;

  const VisionSuiteScreen({super.key, required this.appState});

  @override
  State<VisionSuiteScreen> createState() => _VisionSuiteScreenState();
}

class _VisionSuiteScreenState extends State<VisionSuiteScreen> {
  VisionSubTest _activeTest = VisionSubTest.contrast;
  bool _saving = false;
  String? _saveStatus;
  String? _saveError;

  // ── Contrast Sensitivity state ────────────────────────────────────────────
  static const List<String> _contrastLetters = ['C', 'D', 'H', 'K', 'N', 'O', 'R', 'S', 'V', 'Z'];
  final Random _rng = Random();
  int _csEye = 0; // 0 right, 1 left
  int _csLevelIdx = 0;
  String _csTargetLetter = 'C';
  double _csRightLogCs = 0.0;
  double _csLeftLogCs = 0.0;
  bool _csDone = false;

  // ── Amsler Grid state ─────────────────────────────────────────────────────
  int _amslerEye = 0; // 0 right, 1 left
  bool _amslerUsesLens = false;
  final Set<String> _amslerRightDistorted = <String>{};
  final Set<String> _amslerLeftDistorted = <String>{};

  // ── Jaeger Near Vision state ──────────────────────────────────────────────
  static const double _referenceCardWidthMm = 85.6;
  double _calibrationFraction = 0.45;
  int _jaegerRightBest = 5;
  int _jaegerLeftBest = 5;

  // ── Duochrome Balance state ───────────────────────────────────────────────
  String _duoRight = 'equal';
  String _duoLeft = 'equal';

  // ── Visual Field state ────────────────────────────────────────────────────
  int _vfEye = 0; // 0 right, 1 left
  bool _vfRunning = false;
  VisionQuadrant? _vfActiveStimulus;
  DateTime? _vfStimulusShownAt;
  int _vfTrialIndex = 0;
  int _vfRightMissed = 0;
  int _vfLeftMissed = 0;
  int _vfRightFp = 0;
  int _vfLeftFp = 0;
  final List<({VisionQuadrant quadrant, bool seen, int? rtMs})> _vfTrials = [];
  Timer? _vfTimer;
  Timer? _vfHideTimer;
  bool _vfCatchTrial = false;
  bool _vfRespondedThisTrial = false;
  bool _vfDone = false;

  @override
  void dispose() {
    _vfTimer?.cancel();
    _vfHideTimer?.cancel();
    super.dispose();
  }

  String _createId() =>
      'm_${DateTime.now().microsecondsSinceEpoch}_${_rng.nextInt(9999)}';

  Future<void> _saveMeasurement({
    required String instrumentId,
    required String sourceType,
    required Map<String, dynamic> result,
    required String journeyLabel,
    Map<String, dynamic>? extraMeta,
  }) async {
    setState(() {
      _saving = true;
      _saveStatus = null;
      _saveError = null;
    });
    widget.appState.attachScanToJourney(
      tab: instrumentId,
      label: journeyLabel,
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: _createId(),
          instrumentId: instrumentId,
          sourceType: sourceType,
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          result: result,
          metadata: {
            'platform': 'android',
            'protocol_note':
                'Pemeriksaan penglihatan lanjutan bersifat indikatif non-diagnostik.',
            ...?extraMeta,
          },
        ),
      );
      if (!mounted) return;
      setState(() {
        _saveStatus = 'Hasil $journeyLabel tersimpan.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _saveError = e.toString();
      });
    } finally {
      if (mounted) {
        setState(() {
          _saving = false;
        });
      }
    }
  }

  // ── Contrast Sensitivity handlers ─────────────────────────────────────────
  void _nextContrastLetter() {
    _csTargetLetter = _contrastLetters[_rng.nextInt(_contrastLetters.length)];
  }

  void _answerContrast(bool readable) {
    final currentLogCs = contrastLogCsLevels[_csLevelIdx];
    setState(() {
      if (readable) {
        if (_csEye == 0) {
          _csRightLogCs = currentLogCs;
        } else {
          _csLeftLogCs = currentLogCs;
        }
        if (_csLevelIdx + 1 < contrastLogCsLevels.length) {
          _csLevelIdx++;
          _nextContrastLetter();
        } else {
          _advanceContrastEye();
        }
      } else {
        _advanceContrastEye();
      }
    });
  }

  void _advanceContrastEye() {
    if (_csEye == 0) {
      _csEye = 1;
      _csLevelIdx = 0;
      _nextContrastLetter();
    } else {
      _csDone = true;
    }
  }

  void _resetContrast() {
    setState(() {
      _csEye = 0;
      _csLevelIdx = 0;
      _csRightLogCs = 0.0;
      _csLeftLogCs = 0.0;
      _csDone = false;
      _nextContrastLetter();
    });
  }

  // ── Visual Field handlers ─────────────────────────────────────────────────
  static const int _vfTotalTrialsPerEye = 8;

  void _startVisualFieldEye(int eye) {
    _vfTimer?.cancel();
    _vfHideTimer?.cancel();
    setState(() {
      _vfEye = eye;
      _vfRunning = true;
      _vfDone = false;
      _vfTrialIndex = 0;
      _vfTrials.clear();
      _vfActiveStimulus = null;
      if (eye == 0) {
        _vfRightFp = 0;
      } else {
        _vfLeftFp = 0;
      }
    });
    _scheduleNextVfTrial();
  }

  void _scheduleNextVfTrial() {
    if (!_vfRunning || !mounted) return;
    if (_vfTrialIndex >= _vfTotalTrialsPerEye) {
      final fp = _vfEye == 0 ? _vfRightFp : _vfLeftFp;
      final summary = summarizeVisualField(trials: _vfTrials, falsePositives: fp);
      setState(() {
        _vfRunning = false;
        _vfActiveStimulus = null;
        if (_vfEye == 0) {
          _vfRightMissed = summary.missedCount;
          _vfEye = 1;
        } else {
          _vfLeftMissed = summary.missedCount;
          _vfDone = true;
        }
      });
      return;
    }

    _vfTimer = Timer(const Duration(milliseconds: 900), () {
      if (!mounted || !_vfRunning) return;
      final isCatch = _vfTrialIndex == 3;
      final q = VisionQuadrant.values[_vfTrialIndex % VisionQuadrant.values.length];
      setState(() {
        _vfCatchTrial = isCatch;
        _vfActiveStimulus = isCatch ? null : q;
        _vfStimulusShownAt = DateTime.now();
        _vfRespondedThisTrial = false;
      });
      _vfHideTimer = Timer(const Duration(milliseconds: 1100), () {
        if (!mounted || !_vfRunning) return;
        if (!_vfCatchTrial && !_vfRespondedThisTrial) {
          _vfTrials.add((quadrant: q, seen: false, rtMs: null));
        }
        setState(() {
          _vfActiveStimulus = null;
          _vfTrialIndex++;
        });
        _scheduleNextVfTrial();
      });
    });
  }

  void _tapVisualFieldSeen() {
    if (!_vfRunning || _vfRespondedThisTrial) return;
    _vfRespondedThisTrial = true;
    if (_vfCatchTrial || _vfActiveStimulus == null) {
      setState(() {
        if (_vfEye == 0) {
          _vfRightFp++;
        } else {
          _vfLeftFp++;
        }
      });
      return;
    }
    final q = _vfActiveStimulus!;
    final rt = _vfStimulusShownAt == null
        ? 400
        : DateTime.now().difference(_vfStimulusShownAt!).inMilliseconds;
    _vfTrials.add((quadrant: q, seen: true, rtMs: rt));
    setState(() {
      _vfActiveStimulus = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tes Penglihatan Lanjutan'),
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FrostedGlassCard(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Suite Skrining Penglihatan Non-Diagnostik',
                    style: AppTypography.titleMedium,
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Hasil bersifat indikatif untuk pemantauan mandiri dan bukan pengganti pemeriksaan dokter spesialis mata.',
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _buildTabChip(VisionSubTest.contrast, 'Kontras'),
                      _buildTabChip(VisionSubTest.amsler, 'Amsler Grid'),
                      _buildTabChip(VisionSubTest.jaeger, 'Baca Dekat (Jaeger)'),
                      _buildTabChip(VisionSubTest.duochrome, 'Duokrom'),
                      _buildTabChip(VisionSubTest.visualField, 'Lapang Pandang'),
                    ],
                  ),
                ],
              ),
            ),
          ),
          if (_saveStatus != null) ...[
            const SizedBox(height: 12),
            Card(
              color: Colors.green.shade50,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(
                  _saveStatus!,
                  style: TextStyle(color: Colors.green.shade900),
                ),
              ),
            ),
          ],
          if (_saveError != null) ...[
            const SizedBox(height: 12),
            Card(
              color: Colors.red.shade50,
              child: Padding(
                padding: const EdgeInsets.all(12),
                child: Text(
                  'Gagal menyimpan: $_saveError',
                  style: TextStyle(color: Colors.red.shade900),
                ),
              ),
            ),
          ],
          const SizedBox(height: 16),
          switch (_activeTest) {
            VisionSubTest.contrast => _buildContrastCard(),
            VisionSubTest.amsler => _buildAmslerCard(),
            VisionSubTest.jaeger => _buildJaegerCard(),
            VisionSubTest.duochrome => _buildDuochromeCard(),
            VisionSubTest.visualField => _buildVisualFieldCard(),
          },
        ],
      ),
    );
  }

  Widget _buildTabChip(VisionSubTest test, String label) {
    final selected = _activeTest == test;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) {
        setState(() {
          _activeTest = test;
          _saveStatus = null;
          _saveError = null;
        });
      },
    );
  }

  Widget _buildContrastCard() {
    final logCs = contrastLogCsLevels[_csLevelIdx];
    final gray = contrastGrayChannel(logCs);
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Sensitivitas Kontras (Pelli-Robson Style)',
                style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              _csDone
                  ? 'Selesai! Kanan: ${_csRightLogCs.toStringAsFixed(2)} logCS · Kiri: ${_csLeftLogCs.toStringAsFixed(2)} logCS'
                  : 'Mata ${_csEye == 0 ? "Kanan" : "Kiri"} · Tingkat ${logCs.toStringAsFixed(2)} logCS',
              style: AppTypography.bodyMedium,
            ),
            const SizedBox(height: 16),
            if (!_csDone) ...[
              Container(
                height: 140,
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: Colors.grey.shade300),
                ),
                alignment: Alignment.center,
                child: Text(
                  _csTargetLetter,
                  style: TextStyle(
                    fontSize: 72,
                    fontWeight: FontWeight.w700,
                    color: Color.fromARGB(255, gray, gray, gray),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _answerContrast(false),
                      child: const Text('Tidak Terlihat'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton(
                      onPressed: () => _answerContrast(true),
                      child: const Text('Terbaca Jelas'),
                    ),
                  ),
                ],
              ),
            ] else ...[
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _resetContrast,
                      child: const Text('Ulangi'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton(
                      onPressed: _saving
                          ? null
                          : () => _saveMeasurement(
                                instrumentId: 'contrast_sensitivity',
                                sourceType: 'contrast_plate_response',
                                result: {
                                  'right_log_cs': _csRightLogCs,
                                  'left_log_cs': _csLeftLogCs,
                                },
                                journeyLabel:
                                    'Kontras: Ka ${_csRightLogCs.toStringAsFixed(2)} / Ki ${_csLeftLogCs.toStringAsFixed(2)} logCS',
                              ),
                      child: const Text('Simpan Hasil'),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildAmslerCard() {
    final activeSet =
        _amslerEye == 0 ? _amslerRightDistorted : _amslerLeftDistorted;
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Amsler Grid (Makula Sentral)', style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              'Fokus pada titik tengah dengan satu mata pada jarak ~30 cm. Ketuk kotak jika garis terlihat bergelombang, buram, atau hilang.',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                ChoiceChip(
                  label: const Text('Mata Kanan'),
                  selected: _amslerEye == 0,
                  onSelected: (_) => setState(() => _amslerEye = 0),
                ),
                const SizedBox(width: 8),
                ChoiceChip(
                  label: const Text('Mata Kiri'),
                  selected: _amslerEye == 1,
                  onSelected: (_) => setState(() => _amslerEye = 1),
                ),
              ],
            ),
            SwitchListTile(
              contentPadding: EdgeInsets.zero,
              title: const Text('Menggunakan kacamata baca/koreksi'),
              value: _amslerUsesLens,
              onChanged: (v) => setState(() => _amslerUsesLens = v),
            ),
            const SizedBox(height: 8),
            Center(
              child: SizedBox(
                width: 260,
                height: 260,
                child: GridView.builder(
                  physics: const NeverScrollableScrollPhysics(),
                  gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: 10,
                  ),
                  itemCount: 100,
                  itemBuilder: (context, idx) {
                    final r = idx ~/ 10;
                    final c = idx % 10;
                    final key = 'R${r}C$c';
                    final distorted = activeSet.contains(key);
                    final isCenter = (r == 4 || r == 5) && (c == 4 || c == 5);
                    return GestureDetector(
                      onTap: () {
                        setState(() {
                          if (distorted) {
                            activeSet.remove(key);
                          } else {
                            activeSet.add(key);
                          }
                        });
                      },
                      child: Container(
                        decoration: BoxDecoration(
                          color: distorted
                              ? Colors.orange.withValues(alpha: 0.45)
                              : Colors.white,
                          border: Border.all(
                            color: Colors.black54,
                            width: 0.6,
                          ),
                        ),
                        alignment: Alignment.center,
                        child: isCenter && r == 4 && c == 4
                            ? const Icon(Icons.circle, size: 7, color: Colors.black)
                            : null,
                      ),
                    );
                  },
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              'Kanan: ${_amslerRightDistorted.isEmpty ? "Normal" : "${_amslerRightDistorted.length} sel distorsi"} · '
              'Kiri: ${_amslerLeftDistorted.isEmpty ? "Normal" : "${_amslerLeftDistorted.length} sel distorsi"}',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            FilledButton(
              onPressed: _saving
                  ? null
                  : () => _saveMeasurement(
                        instrumentId: 'amsler_grid',
                        sourceType: 'amsler_grid_response',
                        result: {
                          'right_normal': _amslerRightDistorted.isEmpty,
                          'left_normal': _amslerLeftDistorted.isEmpty,
                          'right_distorted_cells': _amslerRightDistorted.toList(),
                          'left_distorted_cells': _amslerLeftDistorted.toList(),
                          'uses_corrective_lens': _amslerUsesLens,
                        },
                        journeyLabel:
                            'Amsler: Ka ${_amslerRightDistorted.isEmpty ? "Normal" : "Distorsi"} / Ki ${_amslerLeftDistorted.isEmpty ? "Normal" : "Distorsi"}',
                      ),
              child: const Text('Simpan Hasil Amsler'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildJaegerCard() {
    return LayoutBuilder(
      builder: (context, constraints) {
        final cardWidthPx =
            (constraints.maxWidth - 32).clamp(160.0, 420.0) * _calibrationFraction;
        final pixelsPerMm = cardWidthPx / _referenceCardWidthMm;
        return FrostedGlassCard(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text('Tes Baca Dekat (Jaeger)', style: AppTypography.titleMedium),
                const SizedBox(height: 6),
                Text(
                  'Sesuaikan lebar kotak biru agar sama dengan lebar kartu standar (85,6 mm), lalu pilih teks terkecil yang terbaca jelas pada jarak ~35 cm.',
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 12),
                Center(
                  child: Container(
                    width: cardWidthPx,
                    height: 36,
                    decoration: BoxDecoration(
                      color: AppColors.navy700.withValues(alpha: 0.14),
                      borderRadius: BorderRadius.circular(8),
                      border: Border.all(color: AppColors.navy700),
                    ),
                    alignment: Alignment.center,
                    child: const Text('Lebar Kartu 85,6 mm'),
                  ),
                ),
                Slider(
                  value: _calibrationFraction,
                  min: 0.25,
                  max: 0.9,
                  onChanged: (v) => setState(() => _calibrationFraction = v),
                ),
                const SizedBox(height: 8),
                ...jaegerLevels.map((j) {
                  final dp = jaegerFontSizeDp(j, pixelsPerMm);
                  return Padding(
                    padding: const EdgeInsets.symmetric(vertical: 4),
                    child: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        border: Border.all(color: Colors.grey.shade300),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text('J$j', style: AppTypography.caption),
                          Text(
                            'Kesehatan mata terjaga dengan pemeriksaan rutin.',
                            style: TextStyle(fontSize: dp),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        initialValue: _jaegerRightBest,
                        decoration: const InputDecoration(labelText: 'Terbaik Kanan'),
                        items: jaegerLevels
                            .map((j) => DropdownMenuItem(value: j, child: Text('J$j')))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _jaegerRightBest = v);
                        },
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: DropdownButtonFormField<int>(
                        initialValue: _jaegerLeftBest,
                        decoration: const InputDecoration(labelText: 'Terbaik Kiri'),
                        items: jaegerLevels
                            .map((j) => DropdownMenuItem(value: j, child: Text('J$j')))
                            .toList(),
                        onChanged: (v) {
                          if (v != null) setState(() => _jaegerLeftBest = v);
                        },
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                FilledButton(
                  onPressed: _saving
                      ? null
                      : () => _saveMeasurement(
                            instrumentId: 'near_vision_jaeger',
                            sourceType: 'jaeger_response',
                            result: {
                              'right_best_j': _jaegerRightBest,
                              'left_best_j': _jaegerLeftBest,
                              'pixels_per_mm': double.parse(
                                  pixelsPerMm.toStringAsFixed(2)),
                            },
                            journeyLabel:
                                'Jaeger: Ka J$_jaegerRightBest / Ki J$_jaegerLeftBest',
                          ),
                  child: const Text('Simpan Hasil Jaeger'),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _buildDuochromeCard() {
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Tes Duokrom (Keseimbangan Merah-Hijau)',
                style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              'Lihat lingkaran hitam di kedua sisi. Pilih sisi mana yang tampak lebih tajam/pekat untuk masing-masing mata.',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: Container(
                    height: 120,
                    color: const Color(0xFFE53935),
                    alignment: Alignment.center,
                    child: const Text(
                      'O E',
                      style: TextStyle(
                        fontSize: 36,
                        fontWeight: FontWeight.w800,
                        color: Colors.black,
                      ),
                    ),
                  ),
                ),
                Expanded(
                  child: Container(
                    height: 120,
                    color: const Color(0xFF43A047),
                    alignment: Alignment.center,
                    child: const Text(
                      'O E',
                      style: TextStyle(
                        fontSize: 36,
                        fontWeight: FontWeight.w800,
                        color: Colors.black,
                      ),
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            _buildDuochromeSelector('Mata Kanan', _duoRight,
                (v) => setState(() => _duoRight = v)),
            const SizedBox(height: 8),
            _buildDuochromeSelector(
                'Mata Kiri', _duoLeft, (v) => setState(() => _duoLeft = v)),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: _saving
                  ? null
                  : () => _saveMeasurement(
                        instrumentId: 'duochrome_balance',
                        sourceType: 'duochrome_response',
                        result: {
                          'right_preference': _duoRight,
                          'left_preference': _duoLeft,
                        },
                        journeyLabel: 'Duokrom: Ka $_duoRight / Ki $_duoLeft',
                      ),
              child: const Text('Simpan Hasil Duokrom'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildDuochromeSelector(
      String label, String current, ValueChanged<String> onChanged) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: AppTypography.titleMedium),
        const SizedBox(height: 4),
        Wrap(
          spacing: 8,
          children: [
            ChoiceChip(
              label: const Text('Merah Lebih Jelas'),
              selected: current == 'red',
              onSelected: (_) => onChanged('red'),
            ),
            ChoiceChip(
              label: const Text('Sama Jelas'),
              selected: current == 'equal',
              onSelected: (_) => onChanged('equal'),
            ),
            ChoiceChip(
              label: const Text('Hijau Lebih Jelas'),
              selected: current == 'green',
              onSelected: (_) => onChanged('green'),
            ),
          ],
        ),
      ],
    );
  }

  Widget _buildVisualFieldCard() {
    return FrostedGlassCard(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('Skrining Lapang Pandang Sentral (4 Kuadran)',
                style: AppTypography.titleMedium),
            const SizedBox(height: 6),
            Text(
              'Fokus pada tanda + di tengah. Tekan tombol "Terlihat!" segera saat titik kilat muncul di salah satu sudut.',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 12),
            Container(
              height: 220,
              decoration: BoxDecoration(
                color: Colors.grey.shade900,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Stack(
                children: [
                  const Center(
                    child: Icon(Icons.add, color: Colors.white, size: 28),
                  ),
                  if (_vfActiveStimulus == VisionQuadrant.upperLeft)
                    const Positioned(top: 24, left: 28, child: _StimulusDot()),
                  if (_vfActiveStimulus == VisionQuadrant.upperRight)
                    const Positioned(top: 24, right: 28, child: _StimulusDot()),
                  if (_vfActiveStimulus == VisionQuadrant.lowerLeft)
                    const Positioned(bottom: 24, left: 28, child: _StimulusDot()),
                  if (_vfActiveStimulus == VisionQuadrant.lowerRight)
                    const Positioned(bottom: 24, right: 28, child: _StimulusDot()),
                ],
              ),
            ),
            const SizedBox(height: 12),
            if (!_vfRunning && !_vfDone) ...[
              FilledButton(
                onPressed: () => _startVisualFieldEye(_vfEye),
                child: Text(
                  _vfEye == 0
                      ? 'Mulai Mata Kanan'
                      : 'Lanjut Mata Kiri (Kanan terlewat $_vfRightMissed)',
                ),
              ),
            ] else if (_vfRunning) ...[
              FilledButton(
                onPressed: _tapVisualFieldSeen,
                child: Text(
                  'Terlihat! (${_vfTrialIndex + 1}/$_vfTotalTrialsPerEye)',
                ),
              ),
            ] else ...[
              Text(
                'Selesai! Terlewat: Kanan $_vfRightMissed · Kiri $_vfLeftMissed (False Positive: Ka $_vfRightFp, Ki $_vfLeftFp)',
                style: AppTypography.bodyMedium,
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton(
                      onPressed: () => _startVisualFieldEye(0),
                      child: const Text('Ulangi'),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: FilledButton(
                      onPressed: _saving
                          ? null
                          : () => _saveMeasurement(
                                instrumentId: 'visual_field_screening',
                                sourceType: 'visual_field_response',
                                result: {
                                  'right_missed': _vfRightMissed,
                                  'left_missed': _vfLeftMissed,
                                  'right_false_positives': _vfRightFp,
                                  'left_false_positives': _vfLeftFp,
                                },
                                journeyLabel:
                                    'Lapang Pandang: Ka -$_vfRightMissed / Ki -$_vfLeftMissed',
                              ),
                      child: const Text('Simpan Hasil'),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _StimulusDot extends StatelessWidget {
  const _StimulusDot();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 18,
      height: 18,
      decoration: const BoxDecoration(
        color: Colors.amberAccent,
        shape: BoxShape.circle,
      ),
    );
  }
}

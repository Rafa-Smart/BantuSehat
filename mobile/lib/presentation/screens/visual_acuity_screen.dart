// Adaptive Staircase Visual Acuity Screening (Tumbling E & Landolt C).
// Inspired by Peek Acuity (Bastawrous et al., JAMA Ophthalmology) & ETDRS fractional scoring.
// Non-diagnostic indicative self-screening with shared 85.6 mm screen calibration.

import 'dart:math';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/services/display_calibration_store.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/visual_acuity_staircase.dart';
import '../state/healty_app_state.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';

const _visualAcuityMethodology = MethodologyReference(
  title: 'Skrining Ketajaman Penglihatan Jarak Jauh',
  protocolSummary:
      'Menggunakan algoritma Adaptive Staircase 1-up 2-down (step 0,1 logMAR dari 1,0 hingga -0,1) '
      'dengan 2 trial latihan awal, kalibrasi kartu standar ISO/IEC 7810 (85,6 mm), opsi crowding bars, '
      'serta tombol "Buram/Tidak Jelas" untuk mengurangi bias tebakan acak 25%.',
  metricNotes:
      'Estimasi logMAR dirata-ratakan dari titik reversal lalu ditampilkan sebagai ekuivalen Snellen; ini bukan hasil refraksi klinis.',
  validationStatus:
      'Tumbling E digunakan dalam skrining komunitas Kemenkes. Implementasi layar dan algoritma BantuSehat belum dibandingkan langsung dengan kartu standar/ETDRS; akurasi versi ini belum diketahui.',
  citations: [
    'Bastawrous A, et al. Development and Validation of a Smartphone-Based Visual Acuity Test (Peek Acuity). JAMA Ophthalmology. 2015.',
    'Ferris FL, et al. New visual acuity charts for clinical research (ETDRS). Am J Ophthalmol. 1982.',
    'WHO. Vision and eye screening implementation handbook. 2024.',
  ],
  limitations:
      'Hanya menilai ketajaman jarak jauh, bukan kesehatan mata secara menyeluruh. Kemenkes memakai 6/12 sebagai batas tindak lanjut skrining sederhana. Ukuran optotipe, jarak, koreksi kacamata, kecerahan, dan skala layar dapat memengaruhi hasil.',
);

class VisualAcuityScreen extends StatefulWidget {
  final HealtyAppState appState;

  const VisualAcuityScreen({super.key, required this.appState});

  @override
  State<VisualAcuityScreen> createState() => _VisualAcuityScreenState();
}

class _VisualAcuityScreenState extends State<VisualAcuityScreen> {
  static const double _testDistanceMm = 2000;
  static const List<String> _directions = ['up', 'right', 'down', 'left'];

  ScreeningStage _stage = ScreeningStage.prepare;
  double _calibrationFraction = 0.44;
  double? _logicalPixelsPerMm;
  bool _showRecalibrate = false;
  String _optotype = 'tumbling_e';
  bool _crowdingBars = true;
  bool _usesLens = false;

  // Practice stage
  int _practiceDone = 0;
  String? _practiceFeedback;

  // Active staircase per eye
  int _eye = 0; // 0 right, 1 left
  bool _eyeReady = false;
  VisualAcuityStaircase _rightStaircase = VisualAcuityStaircase();
  VisualAcuityStaircase _leftStaircase = VisualAcuityStaircase();
  VisualAcuityEyeSummary? _rightSummary;
  VisualAcuityEyeSummary? _leftSummary;
  String _currentDirection = 'right';

  bool _saving = false;
  String? _saveError;
  String? _measurementId;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _initCalibrationAndHistory();
  }

  Future<void> _initCalibrationAndHistory() async {
    final saved = await DisplayCalibrationStore.load();
    if (mounted && saved != null) {
      setState(() => _logicalPixelsPerMm = saved.pixelsPerMm);
    }
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'visual_acuity',
        limit: 15,
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  VisualAcuityStaircase get _activeStaircase =>
      _eye == 0 ? _rightStaircase : _leftStaircase;

  double _optotypeHeightDp(double logMar) {
    final heightMm = _testDistanceMm * 0.001454441 * pow(10, logMar);
    return heightMm * (_logicalPixelsPerMm ?? 4.0);
  }

  String _pickNextDirection([String? avoid]) {
    final rng = Random.secure();
    var next = _directions[rng.nextInt(_directions.length)];
    if (avoid != null && next == avoid) {
      next = _directions[rng.nextInt(_directions.length)];
    }
    return next;
  }

  Future<void> _saveCalibration(double availableWidth) async {
    final referenceLengthDp = availableWidth * _calibrationFraction;
    if (referenceLengthDp < 70) return;
    final ppm = referenceLengthDp / DisplayCalibrationStore.referenceCardWidthMm;
    await DisplayCalibrationStore.save(ppm);
    if (!mounted) return;
    setState(() {
      _logicalPixelsPerMm = ppm;
      _showRecalibrate = false;
    });
  }

  void _startPractice() {
    HapticFeedback.selectionClick();
    setState(() {
      _stage = ScreeningStage.practice;
      _practiceDone = 0;
      _practiceFeedback = null;
      _currentDirection = _pickNextDirection();
    });
  }

  void _startActiveSession() {
    HapticFeedback.mediumImpact();
    setState(() {
      _stage = ScreeningStage.active;
      _eye = 0;
      _eyeReady = false;
      _rightStaircase = VisualAcuityStaircase();
      _leftStaircase = VisualAcuityStaircase();
      _rightSummary = null;
      _leftSummary = null;
      _measurementId = null;
      _saveError = null;
      _currentDirection = _pickNextDirection();
    });
  }

  void _handlePracticeAnswer(String? dir) {
    HapticFeedback.selectionClick();
    final ok = dir == _currentDirection;
    if (!ok) {
      setState(() {
        _practiceFeedback =
            'Belum tepat — lihat arah bukaan simbol lalu tekan panah yang sama.';
      });
      return;
    }
    final nextCount = _practiceDone + 1;
    if (nextCount >= 2) {
      _startActiveSession();
    } else {
      setState(() {
        _practiceDone = nextCount;
        _practiceFeedback = 'Tepat! Satu percobaan latihan lagi.';
        _currentDirection = _pickNextDirection(_currentDirection);
      });
    }
  }

  void _handleActiveAnswer(String? responseDirection) {
    HapticFeedback.selectionClick();
    final sc = _activeStaircase;
    sc.recordResponse(
      expectedDirection: _currentDirection,
      responseDirection: responseDirection,
    );

    if (!sc.isFinished) {
      setState(() {
        _currentDirection = _pickNextDirection(_currentDirection);
      });
      return;
    }

    if (_eye == 0) {
      setState(() {
        _rightSummary = sc.summarize();
        _eye = 1;
        _eyeReady = false;
        _currentDirection = _pickNextDirection();
      });
    } else {
      final rSum = _rightSummary ?? _rightStaircase.summarize();
      final lSum = sc.summarize();
      setState(() {
        _rightSummary = rSum;
        _leftSummary = lSum;
        _stage = ScreeningStage.result;
      });
      _saveResult(rSum, lSum);
    }
  }

  Future<void> _saveResult(
    VisualAcuityEyeSummary right,
    VisualAcuityEyeSummary left,
  ) async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    final id = _measurementId ??= generateUuidV4();
    final rel = (right.reliabilityGrade == 'low' || left.reliabilityGrade == 'low')
        ? 'low'
        : (right.reliabilityGrade == 'medium' || left.reliabilityGrade == 'medium')
            ? 'medium'
            : 'high';

    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'visual_acuity',
          sourceType: 'tumbling_e_response',
          measuredAt: DateTime.now().toUtc(),
          protocolVersion: 'visual-acuity-staircase-2.0',
          algorithmVersion: 'peek-1up2down-logmar-2.0',
          qualityStatus: rel == 'low' ? 'fair' : 'indicative',
          result: {
            'right_correct': right.correct,
            'right_trials': right.trials,
            'left_correct': left.correct,
            'left_trials': left.trials,
            'right_logmar_estimate': right.estimatedLogMar,
            'left_logmar_estimate': left.estimatedLogMar,
            'right_snellen': right.snellenEquivalent,
            'left_snellen': left.snellenEquivalent,
            'right_reversals': right.reversals,
            'left_reversals': left.reversals,
            'uses_corrective_lens': _usesLens,
            'test_distance_mm': _testDistanceMm,
          },
          metadata: {
            'platform': 'android',
            'optotype': _optotype,
            'crowding_bars': _crowdingBars,
            'display_calibration_mm': DisplayCalibrationStore.referenceCardWidthMm,
            'pixels_per_mm': double.parse((_logicalPixelsPerMm ?? 4.0).toStringAsFixed(3)),
            'reliability_grade': rel,
            'protocol_note':
                'Adaptive staircase 1-up 2-down; hasil indikatif non-diagnostik.',
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'visual_acuity',
        label:
            'Ketajaman Mata: Ka ${right.snellenEquivalent} (${right.estimatedLogMar} logMAR) · Ki ${left.snellenEquivalent} (${left.estimatedLogMar} logMAR)',
      );
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'visual_acuity',
        limit: 15,
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {
      if (mounted) {
        setState(
          () => _saveError =
              'Hasil tampil, tetapi belum tersimpan. Periksa koneksi lalu coba simpan ulang.',
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Text(
          'Ketajaman Penglihatan',
          style: AppTypography.titleLarge.copyWith(color: AppColors.navy800),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppColors.canvasGradient),
        child: SafeArea(
          child: LayoutBuilder(
            builder: (context, constraints) => ListView(
              padding: const EdgeInsets.fromLTRB(16, 6, 16, 28),
              children: [
                ScreeningStageStepper(
                  current: _stage,
                  methodology: _visualAcuityMethodology,
                ),
                const SizedBox(height: 14),
                if (_stage == ScreeningStage.prepare)
                  _buildPrepareStage(constraints.maxWidth)
                else if (_stage == ScreeningStage.practice)
                  _buildPracticeStage(constraints.maxWidth)
                else if (_stage == ScreeningStage.active)
                  _buildActiveStage(constraints.maxWidth)
                else
                  _buildResultStage(),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildPrepareStage(double maxWidth) {
    final calibrated = _logicalPixelsPerMm != null && !_showRecalibrate;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        FrostedGlassCard(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('TUMBLING E & LANDOLT C · ADAPTIVE STAIRCASE', style: AppTypography.eyebrow),
              const SizedBox(height: 4),
              Text('Persiapan Pengukuran (Jarak 2 Meter)', style: AppTypography.titleLarge),
              const SizedBox(height: 8),
              const _PrepBullet(
                icon: Icons.straighten_rounded,
                text: 'Posisikan mata sekitar 2 meter dari layar (atau 2 langkah dewasa).',
              ),
              const _PrepBullet(
                icon: Icons.wb_sunny_outlined,
                text: 'Atur kecerahan layar tinggi dan hindari pantulan lampu langsung.',
              ),
              const _PrepBullet(
                icon: Icons.visibility_off_outlined,
                text: 'Uji mata kanan dan kiri bergantian; tutup mata lain tanpa menekannya.',
              ),
              const SizedBox(height: 12),
              Text('Pilihan Optotype', style: AppTypography.titleMedium),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: [
                  ChoiceChip(
                    label: const Text('Tumbling E'),
                    selected: _optotype == 'tumbling_e',
                    onSelected: (_) => setState(() => _optotype = 'tumbling_e'),
                  ),
                  ChoiceChip(
                    label: const Text('Landolt C'),
                    selected: _optotype == 'landolt_c',
                    onSelected: (_) => setState(() => _optotype = 'landolt_c'),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                value: _crowdingBars,
                onChanged: (v) => setState(() => _crowdingBars = v),
                title: const Text('Aktifkan bingkai optotipe (opsional)'),
                subtitle: const Text('Bingkai ini mengubah tampilan stimulus; belum divalidasi untuk aplikasi ini.'),
              ),
              SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                value: _usesLens,
                onChanged: (v) => setState(() => _usesLens = v),
                title: const Text('Memakai kacamata / lensa kontak saat tes'),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        FrostedGlassCard(
          padding: const EdgeInsets.all(18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text('Kalibrasi Kartu 85,6 mm', style: AppTypography.titleMedium),
                  if (calibrated)
                    TextButton(
                      onPressed: () => setState(() => _showRecalibrate = true),
                      child: const Text('Kalibrasi Ulang'),
                    ),
                ],
              ),
              if (calibrated) ...[
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: const Color(0xFFECFDF5),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.triageGreen.withValues(alpha: 0.3)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.verified_rounded, color: AppColors.triageGreen, size: 20),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          'Layar terkalibrasi (${_logicalPixelsPerMm!.toStringAsFixed(2)} dp/mm) & tersimpan otomatis untuk semua tes mata.',
                          style: AppTypography.bodySmall.copyWith(color: AppColors.triageGreen),
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                FilledButton.icon(
                  onPressed: _startPractice,
                  icon: const Icon(Icons.play_arrow_rounded),
                  label: const Text('Lanjut ke Latihan Singkat (2x)'),
                ),
              ] else ...[
                Text(
                  'Tempelkan kartu ATM/KTP (lebar 85,6 mm) ke layar, lalu geser slider sampai kotak biru sama panjang.',
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 14),
                Center(
                  child: Container(
                    width: (maxWidth - 68) * _calibrationFraction,
                    height: 44,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(
                      color: AppColors.sky100,
                      borderRadius: BorderRadius.circular(10),
                      border: Border.all(color: AppColors.navy700, width: 2),
                    ),
                    child: Text(
                      '85,6 mm',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.navy800,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ),
                ),
                Slider(
                  value: _calibrationFraction,
                  min: 0.28,
                  max: 0.92,
                  onChanged: (v) => setState(() => _calibrationFraction = v),
                ),
                FilledButton.icon(
                  onPressed: () => _saveCalibration(maxWidth - 68),
                  icon: const Icon(Icons.check_circle_outline_rounded),
                  label: const Text('Simpan Kalibrasi Layar'),
                ),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildPracticeStage(double maxWidth) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ScreeningPracticeBanner(
          message: 'Percobaan ${_practiceDone + 1}/2: Pilih arah bukaan simbol di bawah.',
          onSkip: _startActiveSession,
        ),
        const SizedBox(height: 12),
        FrostedGlassCard(
          padding: const EdgeInsets.all(20),
          child: Column(
            children: [
              _optotypeCanvas(sizeDp: 82, showCrowding: _crowdingBars),
              if (_practiceFeedback != null) ...[
                const SizedBox(height: 10),
                Text(
                  _practiceFeedback!,
                  textAlign: TextAlign.center,
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
              const SizedBox(height: 16),
              _directionPad(onSelect: _handlePracticeAnswer, allowUnsure: false),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildActiveStage(double maxWidth) {
    final eyeName = _eye == 0 ? 'Mata Kanan' : 'Mata Kiri';
    final coverEye = _eye == 0 ? 'kiri' : 'kanan';

    if (!_eyeReady) {
      return FrostedGlassCard(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('LANGKAH ${_eye + 1} DARI 2', style: AppTypography.eyebrow),
            const SizedBox(height: 4),
            Text('Siapkan $eyeName', style: AppTypography.headlineMedium),
            const SizedBox(height: 8),
            Text(
              'Tetap pada jarak 2 meter. Tutup mata $coverEye dengan telapak tangan tanpa menekan kelopak mata. '
              'Jika simbol terlihat buram/tidak jelas, tekan tombol "Buram" di tengah — jangan menebak.',
              style: AppTypography.bodyMedium,
            ),
            const SizedBox(height: 18),
            FilledButton.icon(
              onPressed: () => setState(() => _eyeReady = true),
              icon: const Icon(Icons.visibility_rounded),
              label: Text('Mulai Uji $eyeName'),
            ),
          ],
        ),
      );
    }

    final sc = _activeStaircase;
    final optSize = _optotypeHeightDp(sc.currentLogMar)
        .clamp(6.0, (maxWidth - 110).clamp(60.0, 200.0))
        .toDouble();

    return FrostedGlassCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '$eyeName · ${sc.currentLogMar.toStringAsFixed(1)} logMAR',
                style: AppTypography.titleMedium.copyWith(color: AppColors.navy800),
              ),
              Text(
                'Uji #${sc.trialCount + 1} · Rev ${sc.reversalCount}/4',
                style: AppTypography.caption,
              ),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(6),
            child: LinearProgressIndicator(
              value: sc.progressFraction,
              minHeight: 7,
              backgroundColor: AppColors.sky100,
              valueColor: const AlwaysStoppedAnimation<Color>(AppColors.sky600),
            ),
          ),
          const SizedBox(height: 18),
          _optotypeCanvas(sizeDp: optSize, showCrowding: _crowdingBars),
          const SizedBox(height: 18),
          _directionPad(onSelect: _handleActiveAnswer, allowUnsure: true),
        ],
      ),
    );
  }

  Widget _optotypeCanvas({required double sizeDp, required bool showCrowding}) {
    final barThickness = (sizeDp / 5).clamp(1.5, 10.0);
    final gap = (sizeDp * 0.5).clamp(4.0, 26.0);
    return Container(
      constraints: const BoxConstraints(minHeight: 276),
      padding: const EdgeInsets.symmetric(vertical: 16),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.sky200, width: 1.5),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (showCrowding)
            Container(
              width: sizeDp,
              height: barThickness,
              margin: EdgeInsets.only(bottom: gap),
              color: AppColors.navy800,
            ),
          Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (showCrowding)
                Container(
                  width: barThickness,
                  height: sizeDp,
                  margin: EdgeInsets.only(right: gap),
                  color: AppColors.navy800,
                ),
              CustomPaint(
                size: Size.square(sizeDp),
                painter: _optotype == 'landolt_c'
                    ? _LandoltCPainter(
                        direction: _currentDirection,
                        color: AppColors.navy950,
                      )
                    : _TumblingEPainter(
                        direction: _currentDirection,
                        color: AppColors.navy950,
                      ),
              ),
              if (showCrowding)
                Container(
                  width: barThickness,
                  height: sizeDp,
                  margin: EdgeInsets.only(left: gap),
                  color: AppColors.navy800,
                ),
            ],
          ),
          if (showCrowding)
            Container(
              width: sizeDp,
              height: barThickness,
              margin: EdgeInsets.only(top: gap),
              color: AppColors.navy800,
            ),
        ],
      ),
    );
  }

  Widget _directionPad({
    required void Function(String? dir) onSelect,
    required bool allowUnsure,
  }) {
    Widget padBtn(String dir, IconData icon, String label) => SizedBox(
          width: 96,
          height: 52,
          child: OutlinedButton(
            onPressed: () => onSelect(dir),
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.navy800,
              side: const BorderSide(color: AppColors.sky300, width: 1.5),
              shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Icon(icon, size: 22),
                Text(label, style: const TextStyle(fontSize: 10.5, fontWeight: FontWeight.w700)),
              ],
            ),
          ),
        );

    return Column(
      children: [
        padBtn('up', Icons.keyboard_arrow_up_rounded, 'Atas'),
        const SizedBox(height: 8),
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            padBtn('left', Icons.keyboard_arrow_left_rounded, 'Kiri'),
            const SizedBox(width: 8),
            if (allowUnsure)
              SizedBox(
                width: 84,
                height: 52,
                child: FilledButton.tonal(
                  onPressed: () => onSelect(null),
                  style: FilledButton.styleFrom(
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
                    padding: EdgeInsets.zero,
                  ),
                  child: const Text(
                    'Buram',
                    style: TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
                  ),
                ),
              )
            else
              const SizedBox(width: 84),
            const SizedBox(width: 8),
            padBtn('right', Icons.keyboard_arrow_right_rounded, 'Kanan'),
          ],
        ),
        const SizedBox(height: 8),
        padBtn('down', Icons.keyboard_arrow_down_rounded, 'Bawah'),
      ],
    );
  }

  Widget _buildResultStage() {
    final r = _rightSummary ?? _rightStaircase.summarize();
    final l = _leftSummary ?? _leftStaircase.summarize();
    final worst = max(r.estimatedLogMar, l.estimatedLogMar);
    final rel = (r.reliabilityGrade == 'low' || l.reliabilityGrade == 'low')
        ? ReliabilityGrade.low
        : (r.reliabilityGrade == 'medium' || l.reliabilityGrade == 'medium')
            ? ReliabilityGrade.medium
            : ReliabilityGrade.high;
    final status = worst >= 0.30
        ? IndicativeStatus.consult
        : (worst < 0.20 && rel != ReliabilityGrade.low)
            ? IndicativeStatus.normal
            : IndicativeStatus.monitor;

    final trendValues = _history
        .map((e) => (e.result['right_logmar_estimate'] as num?)?.toDouble())
        .whereType<double>()
        .toList()
        .reversed
        .toList();

    final interpretation = switch (status) {
      IndicativeStatus.normal =>
        'Ketajaman relatif pada kedua mata berada di rentang baik (< 0.20 logMAR, setara ≥ 6/9.5) dengan konsistensi memadai. Tetap lakukan pemeriksaan mata rutin bila ada keluhan.',
      IndicativeStatus.monitor =>
        'Salah satu mata mencatat estimasi ${worst.toStringAsFixed(2)} logMAR atau keandalan sesi belum tinggi. Ulangi skrining pada jarak dan pencahayaan stabil atau jadwalkan pengecekan refraksi.',
      IndicativeStatus.consult =>
        'Estimasi pada salah satu mata (${worst.toStringAsFixed(2)} logMAR) mencapai atau melewati ambang tindak lanjut 6/12 (0.30 logMAR). Lakukan pemeriksaan mata lengkap di Puskesmas, optik tepercaya, atau dokter mata.',
    };

    final summaryText =
        'BantuSehat · Ketajaman Penglihatan (Indikatif Non-Diagnostik)\n'
        'Mata Kanan: ${r.snellenEquivalent} (${r.estimatedLogMar.toStringAsFixed(2)} logMAR, ${r.reversals} reversal)\n'
        'Mata Kiri: ${l.snellenEquivalent} (${l.estimatedLogMar.toStringAsFixed(2)} logMAR, ${l.reversals} reversal)\n'
        'Optotype: $_optotype · Crowding bars: ${_crowdingBars ? "Ya" : "Tidak"}';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ScreeningResultCard(
          title: 'Hasil Ketajaman Penglihatan Adaptif',
          status: status,
          reliability: rel,
          reliabilityNote:
              'Konsistensi respons sesi · reversal Ka ${r.reversals}, Ki ${l.reversals}',
          metrics: [
            ScreeningMetricTile(
              label: 'Mata Kanan',
              value: r.snellenEquivalent,
              sublabel: '${r.estimatedLogMar.toStringAsFixed(2)} logMAR',
              accentColor: r.estimatedLogMar >= 0.30
                  ? AppColors.triageRed
                  : r.estimatedLogMar < 0.20
                      ? AppColors.kemenkesGreen
                      : AppColors.amber600,
            ),
            ScreeningMetricTile(
              label: 'Mata Kiri',
              value: l.snellenEquivalent,
              sublabel: '${l.estimatedLogMar.toStringAsFixed(2)} logMAR',
              accentColor: l.estimatedLogMar >= 0.30
                  ? AppColors.triageRed
                  : l.estimatedLogMar < 0.20
                      ? AppColors.kemenkesGreen
                      : AppColors.amber600,
            ),
            ScreeningMetricTile(
              label: 'Total Percobaan',
              value: '${r.trials + l.trials}',
              sublabel: 'Buram: ${r.unsureCount + l.unsureCount}',
            ),
          ],
          chart: Column(
            children: [
              BarComparisonChart(
                title:
                    'Perbandingan Ketajaman Relatif (Semakin tinggi semakin tajam)',
                items: [
                  BarChartItem(
                    label: 'Mata Kanan (${r.snellenEquivalent})',
                    value: (1.1 - r.estimatedLogMar).clamp(0.1, 1.2),
                    maxValue: 1.2,
                    valueText: '${r.estimatedLogMar.toStringAsFixed(2)} logMAR',
                    color: AppColors.sky600,
                  ),
                  BarChartItem(
                    label: 'Mata Kiri (${l.snellenEquivalent})',
                    value: (1.1 - l.estimatedLogMar).clamp(0.1, 1.2),
                    maxValue: 1.2,
                    valueText: '${l.estimatedLogMar.toStringAsFixed(2)} logMAR',
                    color: AppColors.navy700,
                  ),
                ],
              ),
              if (trendValues.length >= 2) ...[
                const SizedBox(height: 10),
                SparklineTrendChart(
                  title:
                      'Tren Estimasi logMAR Mata Kanan (lebih rendah lebih tajam)',
                  values: trendValues,
                  unit: 'logMAR',
                ),
              ],
            ],
          ),
          interpretation: interpretation,
          whenToSeeDoctor:
              'Segera cari pertolongan bila penglihatan turun mendadak, mata nyeri hebat, muncul kilatan/bayangan seperti tirai, atau lapang pandang hilang. Hasil tes mandiri yang baik tidak menyingkirkan masalah mata.',
          shareableSummary: summaryText,
          saving: _saving,
          saveError: _saveError,
          onRetrySave: () => _saveResult(r, l),
          onRetake: () => setState(() {
            _rightSummary = null;
            _leftSummary = null;
            _measurementId = null;
            _saveError = null;
            _stage = ScreeningStage.prepare;
          }),
          onConsultAi: () {
            widget.appState.attachScanToJourney(
              tab: 'visual_acuity',
              label:
                  'Ketajaman Mata: Ka ${r.snellenEquivalent} (${r.estimatedLogMar} logMAR) · Ki ${l.snellenEquivalent} (${l.estimatedLogMar} logMAR)',
            );
            widget.appState.prepareChatDraft(
              'Saya baru menyelesaikan tes Ketajaman Penglihatan Adaptif. Mata Kanan: ${r.snellenEquivalent} (${r.estimatedLogMar} logMAR), Mata Kiri: ${l.snellenEquivalent} (${l.estimatedLogMar} logMAR). Mohon jelaskan arti hasil ini dan langkah pemeriksaan lanjutan yang disarankan.',
            );
            widget.appState.setTabIndex(1);
            Navigator.of(context).popUntil((route) => route.isFirst);
          },
        ),
      ],
    );
  }
}

class _PrepBullet extends StatelessWidget {
  final IconData icon;
  final String text;

  const _PrepBullet({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 6),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 17, color: AppColors.sky600),
            const SizedBox(width: 8),
            Expanded(child: Text(text, style: AppTypography.bodySmall)),
          ],
        ),
      );
}

class _TumblingEPainter extends CustomPainter {
  final String direction;
  final Color color;

  const _TumblingEPainter({required this.direction, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final cell = size.shortestSide / 5;
    final paint = Paint()..color = color;
    canvas.save();
    final angle = switch (direction) {
      'up' => 3 * pi / 2,
      'right' => 0.0,
      'down' => pi / 2,
      'left' => pi,
      _ => 0.0,
    };
    canvas.translate(size.width / 2, size.height / 2);
    canvas.rotate(angle);
    canvas.translate(-size.width / 2, -size.height / 2);
    canvas.drawRect(Rect.fromLTWH(0, 0, cell, size.height), paint);
    for (final row in const [0, 2, 4]) {
      canvas.drawRect(Rect.fromLTWH(0, row * cell, size.width, cell), paint);
    }
    canvas.restore();
  }

  @override
  bool shouldRepaint(covariant _TumblingEPainter oldDelegate) =>
      oldDelegate.direction != direction || oldDelegate.color != color;
}

class _LandoltCPainter extends CustomPainter {
  final String direction;
  final Color color;

  const _LandoltCPainter({required this.direction, required this.color});

  @override
  void paint(Canvas canvas, Size size) {
    final stroke = size.shortestSide / 5;
    final radius = (size.shortestSide - stroke) / 2;
    if (radius <= 0) return;

    final gapAngle = 2 * asin((stroke / 2) / radius).clamp(0.0, 1.0);
    final centerAngle = switch (direction) {
      'right' => 0.0,
      'down' => pi / 2,
      'left' => pi,
      'up' => 3 * pi / 2,
      _ => 0.0,
    };

    final paint = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = stroke
      ..strokeCap = StrokeCap.butt;

    canvas.drawArc(
      Rect.fromCircle(
        center: Offset(size.width / 2, size.height / 2),
        radius: radius,
      ),
      centerAngle + gapAngle,
      2 * pi - 2 * gapAngle,
      false,
      paint,
    );
  }

  @override
  bool shouldRepaint(covariant _LandoltCPainter oldDelegate) =>
      oldDelegate.direction != direction || oldDelegate.color != color;
}

// Multi-Axis Pseudo-Isochromatic Color Perception Screening (12 Plates: 2 Control + Protan/Deutan/Tritan).
// Own procedural implementation (NOT Ishihara), indicative non-diagnostic, with 4-AFC & UUID v4 persistence.

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/color_plate_generator.dart';
import '../state/healty_app_state.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';

const _colorVisionMethodology = MethodologyReference(
  title: 'Skrining Persepsi Warna 12-Plat Multi-Sumbu (Non-Ishihara)',
  protocolSummary:
      'Menggunakan 12 plat titik pseudo-isokromatik prosedural dengan luminance jitter acak: '
      '2 plat kontrol (#1 & #7) untuk validasi tampilan, 4 plat sumbu Protan (merah), '
      '4 plat sumbu Deutan (hijau), dan 2 plat sumbu Tritan (biru-kuning). Jawaban memakai 4-AFC + "Tidak terlihat".',
  metricNotes:
      'Kedua plat kontrol wajib terbaca benar agar sesi dinyatakan valid. Skor diuraikan per sumbu warna '
      'sebagai indikator awal non-diagnostik.',
  citations: [
    'Birch J. Diagnosis of Defective Colour Vision (2nd Ed.) — Pseudo-isochromatic Confusion Axes.',
    'CIE 1931 Chromaticity & Protan/Deutan/Tritan Confusion Lines Reference.',
  ],
  limitations:
      'Bukan plat Ishihara resmi dan bukan alat diagnosis. Kalibrasi warna panel layar, mode malam, '
      'dan pencahayaan ruangan dapat memengaruhi persepsi warna secara signifikan.',
);

class ColorVisionScreen extends StatefulWidget {
  final HealtyAppState appState;

  const ColorVisionScreen({super.key, required this.appState});

  @override
  State<ColorVisionScreen> createState() => _ColorVisionScreenState();
}

class _ColorVisionScreenState extends State<ColorVisionScreen> {
  List<ColorPlate> _plates = const [];
  final List<int?> _answers = [];
  int _seed = 0;
  bool _started = false;
  ColorScreeningScore? _score;
  bool _saving = false;
  String? _saveError;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'color_vision',
      );
      if (mounted) setState(() => _history = rows);
    } catch (_) {}
  }

  void _start() {
    HapticFeedback.selectionClick();
    _seed = DateTime.now().millisecondsSinceEpoch % 1000000;
    setState(() {
      _plates = buildExtendedColorSession(_seed);
      _answers.clear();
      _score = null;
      _saveError = null;
      _started = true;
    });
  }

  Future<void> _answer(int? digit) async {
    HapticFeedback.selectionClick();
    _answers.add(digit);
    if (_answers.length < _plates.length) {
      setState(() {});
      return;
    }
    final score = scoreColorSession(_plates, _answers);
    setState(() => _score = score);
    if (score.controlPassed) await _save(score);
  }

  Future<void> _save(ColorScreeningScore score) async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    widget.appState.attachScanToJourney(
      tab: 'color_vision',
      label:
          'Warna 12-Plat: ${score.testCorrect}/${score.testTotal} benar (P ${score.protanCorrect}/${score.protanTotal}, D ${score.deutanCorrect}/${score.deutanTotal}, T ${score.tritanCorrect}/${score.tritanTotal})',
    );
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'color_vision',
          sourceType: 'color_plate_response',
          measuredAt: DateTime.now().toUtc(),
          qualityStatus: 'indicative',
          protocolVersion: 'color-plates-12-2.0',
          algorithmVersion: 'color-multiaxis-2.0',
          result: {
            'plates_total': score.platesTotal,
            'plates_correct': score.platesCorrect,
            'control_passed': score.controlPassed,
            'test_total': score.testTotal,
            'test_correct': score.testCorrect,
            'protan_correct': score.protanCorrect,
            'protan_total': score.protanTotal,
            'deutan_correct': score.deutanCorrect,
            'deutan_total': score.deutanTotal,
            'tritan_correct': score.tritanCorrect,
            'tritan_total': score.tritanTotal,
            'screen_outcome': score.outcome,
          },
          metadata: {
            'platform': 'android',
            'seed': _seed,
            'plate_type': 'procedural_multiaxis_12',
            'reliability_grade': score.controlPassed ? 'high' : 'low',
          },
        ),
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        setState(() => _saveError = e.toString().replaceFirst('Exception: ', ''));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  String _outcomeText(ColorScreeningScore s) {
    switch (s.outcome) {
      case 'no_indication':
        return 'Tidak ada indikasi gangguan persepsi warna pada skrining 12 plat ini (${s.testCorrect}/${s.testTotal} plat uji benar). Hasil ini bukan jaminan klinis.';
      case 'possible_indication':
        return 'Ada indikasi perbedaan persepsi warna pada sebagian sumbu (${s.testCorrect}/${s.testTotal} plat uji benar). Konsultasikan dengan dokter mata untuk pemeriksaan Ishihara/anomaloskop baku.';
      default:
        return 'Plat kontrol tidak terjawab benar (${s.controlCorrect}/${s.controlTotal}), sehingga hasil tidak valid dan tidak disimpan. Naikkan kecerahan layar, matikan mode malam/filter biru, lalu ulangi.';
    }
  }

  @override
  Widget build(BuildContext context) {
    final answered = _answers.length;
    final done = _score != null;
    final stage = !_started
        ? ScreeningStage.prepare
        : (!done ? ScreeningStage.active : ScreeningStage.result);

    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Text(
          'Skrining Persepsi Warna',
          style: AppTypography.titleLarge.copyWith(color: AppColors.navy800),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppColors.canvasGradient),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
          children: [
            ScreeningStageStepper(
              current: stage,
              methodology: _colorVisionMethodology,
              includePractice: false,
            ),
            const SizedBox(height: 14),
            if (!_started) ...[
              FrostedGlassCard(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('12 PLAT MULTI-SUMBU · NON-ISHIHARA', style: AppTypography.eyebrow),
                    const SizedBox(height: 4),
                    Text('Skrining Persepsi Warna', style: AppTypography.titleLarge),
                    const SizedBox(height: 6),
                    Text(
                      'Plat titik berwarna buatan BantuSehat (bukan plat Ishihara) mencakup 2 plat kontrol serta sumbu Protan, Deutan, dan Tritan. '
                      'Bukan alat diagnosis dan tidak menggantikan pemeriksaan dokter mata.',
                      style: AppTypography.bodyMedium,
                    ),
                    const SizedBox(height: 10),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: AppColors.sky100.withValues(alpha: 0.8),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        'Checklist Layar: Kecerahan maksimal · Matikan Eye Comfort/Night Shift/Filter Biru · Ruangan terang · Kedua mata terbuka.',
                        style: AppTypography.caption.copyWith(color: AppColors.navy800),
                      ),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton.icon(
                        onPressed: _start,
                        icon: const Icon(Icons.palette_rounded),
                        label: const Text('Mulai Skrining Warna'),
                      ),
                    ),
                  ],
                ),
              ),
            ] else if (!done) ...[
              Builder(
                builder: (_) {
                  final plate = _plates[answered];
                  final choices = buildColorDigitChoices(plate.digit, _seed + answered * 19);
                  return FrostedGlassCard(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Plat ${answered + 1} dari ${_plates.length}',
                              style: AppTypography.titleMedium,
                            ),
                            Text(
                              '${(((answered + 1) / _plates.length) * 100).round()}%',
                              style: AppTypography.caption.copyWith(fontWeight: FontWeight.w700),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(6),
                          child: LinearProgressIndicator(
                            value: (answered + 1) / _plates.length,
                            minHeight: 7,
                            backgroundColor: AppColors.sky100,
                            valueColor: const AlwaysStoppedAnimation<Color>(AppColors.sky600),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Container(
                          padding: const EdgeInsets.all(14),
                          decoration: BoxDecoration(
                            color: const Color(0xFF1E293B),
                            borderRadius: BorderRadius.circular(20),
                          ),
                          child: Semantics(
                            label: 'Plat warna ${answered + 1}',
                            child: SizedBox(
                              width: 244,
                              height: 244,
                              child: CustomPaint(painter: _PlatePainter(plate)),
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Text('Angka apa yang terlihat pada plat?', style: AppTypography.bodySmall),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            for (final d in choices)
                              Expanded(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(horizontal: 4),
                                  child: SizedBox(
                                    height: 52,
                                    child: OutlinedButton(
                                      onPressed: () => _answer(d),
                                      style: OutlinedButton.styleFrom(
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(14),
                                        ),
                                      ),
                                      child: Text(
                                        '$d',
                                        style: const TextStyle(
                                          fontSize: 18,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 10),
                        SizedBox(
                          width: double.infinity,
                          child: TextButton(
                            onPressed: () => _answer(null),
                            child: const Text('Tidak terlihat'),
                          ),
                        ),
                      ],
                    ),
                  );
                },
              ),
            ] else ...[
              ScreeningResultCard(
                title: 'Hasil Indikatif Skrining Warna',
                status: !_score!.controlPassed
                    ? IndicativeStatus.monitor
                    : (_score!.outcome == 'no_indication'
                        ? IndicativeStatus.normal
                        : IndicativeStatus.consult),
                reliability:
                    _score!.controlPassed ? ReliabilityGrade.high : ReliabilityGrade.low,
                reliabilityNote:
                    'Plat kontrol: ${_score!.controlCorrect}/${_score!.controlTotal}',
                metrics: [
                  ScreeningMetricTile(
                    label: 'Skor Total',
                    value: '${_score!.testCorrect}/${_score!.testTotal}',
                    sublabel: 'Plat uji',
                  ),
                  ScreeningMetricTile(
                    label: 'Protan / Deutan',
                    value:
                        '${_score!.protanCorrect}/${_score!.protanTotal} · ${_score!.deutanCorrect}/${_score!.deutanTotal}',
                    sublabel: 'Merah · Hijau',
                  ),
                  ScreeningMetricTile(
                    label: 'Tritan',
                    value: '${_score!.tritanCorrect}/${_score!.tritanTotal}',
                    sublabel: 'Biru-Kuning',
                  ),
                ],
                chart: BarComparisonChart(
                  title: 'Akurasi Per Sumbu Warna (Indikatif)',
                  items: [
                    BarChartItem(
                      label: 'Plat Kontrol (Validitas)',
                      value: _score!.controlCorrect.toDouble(),
                      maxValue: _score!.controlTotal.toDouble(),
                      valueText: '${_score!.controlCorrect}/${_score!.controlTotal}',
                      color: AppColors.navy800,
                    ),
                    BarChartItem(
                      label: 'Sumbu Protan (Merah)',
                      value: _score!.protanCorrect.toDouble(),
                      maxValue: _score!.protanTotal.toDouble(),
                      valueText: '${_score!.protanCorrect}/${_score!.protanTotal}',
                      color: AppColors.rose600,
                    ),
                    BarChartItem(
                      label: 'Sumbu Deutan (Hijau)',
                      value: _score!.deutanCorrect.toDouble(),
                      maxValue: _score!.deutanTotal.toDouble(),
                      valueText: '${_score!.deutanCorrect}/${_score!.deutanTotal}',
                      color: AppColors.emerald600,
                    ),
                    BarChartItem(
                      label: 'Sumbu Tritan (Biru-Kuning)',
                      value: _score!.tritanCorrect.toDouble(),
                      maxValue: _score!.tritanTotal.toDouble(),
                      valueText: '${_score!.tritanCorrect}/${_score!.tritanTotal}',
                      color: AppColors.sky600,
                    ),
                  ],
                ),
                interpretation:
                    '${_outcomeText(_score!)}${!_score!.controlPassed ? "\nTidak disimpan." : ""}',
                whenToSeeDoctor:
                    'Untuk keperluan medis, sekolah, atau pekerjaan (seperti tes buta warna resmi), lakukan pemeriksaan buku Ishihara/Farnsworth D-15 di dokter mata.',
                shareableSummary: _score!.controlPassed
                    ? 'Skrining Warna 12-Plat (Non-Ishihara): ${_score!.testCorrect}/${_score!.testTotal} benar (Protan ${_score!.protanCorrect}/${_score!.protanTotal}, Deutan ${_score!.deutanCorrect}/${_score!.deutanTotal}, Tritan ${_score!.tritanCorrect}/${_score!.tritanTotal}).'
                    : null,
                saving: _saving,
                saveError: !_score!.controlPassed ? 'Tidak disimpan.' : _saveError,
                onRetrySave: _score!.controlPassed ? () => _save(_score!) : null,
                onRetake: _start,
              ),
            ],
            const SizedBox(height: 16),
            FrostedGlassCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Riwayat Skrining Warna', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (_history.isEmpty)
                    Text('Belum ada riwayat skrining warna.', style: AppTypography.caption)
                  else
                    for (final item in _history.take(5))
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          item.result['screen_outcome'] == 'possible_indication'
                              ? 'Indikasi perbedaan persepsi warna (${item.result['plates_correct']}/${item.result['plates_total']})'
                              : 'Tidak ada indikasi (${item.result['plates_correct']}/${item.result['plates_total']})',
                          style: AppTypography.bodySmall.copyWith(color: AppColors.textMain),
                        ),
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
      ),
    );
  }
}

class _PlatePainter extends CustomPainter {
  final ColorPlate plate;

  const _PlatePainter(this.plate);

  @override
  void paint(Canvas canvas, Size size) {
    final c = Offset(size.width / 2, size.height / 2);
    final radius = size.shortestSide / 2;
    final paint = Paint()..style = PaintingStyle.fill;
    for (final d in plate.dots) {
      paint.color = Color(0xFF000000 | d.rgb);
      canvas.drawCircle(
        Offset(c.dx + d.x * radius, c.dy + d.y * radius),
        d.r * radius,
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(covariant _PlatePainter old) => old.plate != plate;
}

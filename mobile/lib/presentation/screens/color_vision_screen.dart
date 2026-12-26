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
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/early_detection/test_guide_card.dart';
import '../../domain/services/early_detection/test_guides.dart';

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
  String? _measurementId;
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
      _measurementId = null;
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
    final id = _measurementId ??= generateUuidV4();
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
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
            'reliability_grade': score.controlPassed ? 'medium' : 'low',
          },
        ),
      );
      widget.appState.attachScanToJourney(
        tab: 'color_vision',
        label:
            'Tes Warna 12 Gambar: ${score.testCorrect}/${score.testTotal} benar (P ${score.protanCorrect}/${score.protanTotal}, D ${score.deutanCorrect}/${score.deutanTotal}, T ${score.tritanCorrect}/${score.tritanTotal})',
      );
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        setState(
          () => _saveError = e.toString().replaceFirst('Exception: ', ''),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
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
      appBar: HealtyAppBar(
        title: 'Tes Membedakan Warna',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.colorVision)],
      ),
      body: Container(
        color: AppColors.canvasBg,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
          children: [
            ScreeningStageStepper(current: stage, includePractice: false),
            if (stage != ScreeningStage.result) ...[
              const SizedBox(height: 14),
              TestGuideCard(
                key: ValueKey(stage),
                id: TestGuideId.colorVision,
                compact: stage != ScreeningStage.prepare,
                initiallyExpanded: stage == ScreeningStage.prepare,
              ),
            ],
            const SizedBox(height: 14),
            if (!_started) ...[
              FrostedGlassCard(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '12 PLAT MULTI-SUMBU · NON-ISHIHARA',
                      style: AppTypography.eyebrow,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Tes Membedakan Warna',
                      style: AppTypography.titleLarge,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Gambar titik warna buatan BantuSehat (bukan buku Ishihara): 2 gambar kontrol dan gambar untuk warna merah (Protan), hijau (Deutan), serta biru-kuning (Tritan). '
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
                        'Sebelum mulai: layar paling terang · matikan Eye Comfort/Night Shift/filter biru · ruangan terang · kedua mata terbuka.',
                        style: AppTypography.caption.copyWith(
                          color: AppColors.navy800,
                        ),
                      ),
                    ),
                    const SizedBox(height: 14),
                    SizedBox(
                      width: double.infinity,
                      child: FilledButton.icon(
                        onPressed: _start,
                        icon: const Icon(Icons.palette_rounded),
                        label: const Text('Mulai Tes Warna'),
                      ),
                    ),
                  ],
                ),
              ),
            ] else if (!done) ...[
              Builder(
                builder: (_) {
                  final plate = _plates[answered];
                  final choices = buildColorDigitChoices(
                    plate.digit,
                    _seed + answered * 19,
                  );
                  return FrostedGlassCard(
                    padding: const EdgeInsets.all(18),
                    child: Column(
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              'Gambar ${answered + 1} dari ${_plates.length}',
                              style: AppTypography.titleMedium,
                            ),
                            Text(
                              '${(((answered + 1) / _plates.length) * 100).round()}%',
                              style: AppTypography.caption.copyWith(
                                fontWeight: FontWeight.w700,
                              ),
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
                            valueColor: const AlwaysStoppedAnimation<Color>(
                              AppColors.sky600,
                            ),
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
                            label: 'Gambar warna ${answered + 1}',
                            child: SizedBox(
                              width: 244,
                              height: 244,
                              child: CustomPaint(painter: _PlatePainter(plate)),
                            ),
                          ),
                        ),
                        const SizedBox(height: 14),
                        Text(
                          'Angka apa yang terlihat pada gambar?',
                          style: AppTypography.bodySmall,
                        ),
                        const SizedBox(height: 10),
                        Row(
                          children: [
                            for (final d in choices)
                              Expanded(
                                child: Padding(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 4,
                                  ),
                                  child: SizedBox(
                                    height: 52,
                                    child: OutlinedButton(
                                      onPressed: () => _answer(d),
                                      style: OutlinedButton.styleFrom(
                                        shape: RoundedRectangleBorder(
                                          borderRadius: BorderRadius.circular(
                                            14,
                                          ),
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
              Builder(
                builder: (context) {
                  final s = _score!;
                  final status = !s.controlPassed
                      ? IndicativeStatus.monitor
                      : s.outcome == 'no_indication'
                      ? IndicativeStatus.normal
                      : IndicativeStatus.consult;
                  final missedAxes = <String>[
                    if (s.protanCorrect < s.protanTotal)
                      'Merah/Protan (${s.protanCorrect}/${s.protanTotal})',
                    if (s.deutanCorrect < s.deutanTotal)
                      'Hijau/Deutan (${s.deutanCorrect}/${s.deutanTotal})',
                    if (s.tritanCorrect < s.tritanTotal)
                      'Biru-Kuning/Tritan (${s.tritanCorrect}/${s.tritanTotal})',
                  ];
                  final interp = !s.controlPassed
                      ? 'Gambar kontrol belum terbaca dengan benar, jadi hasil tidak disimpan. Naikkan kecerahan layar, matikan filter cahaya biru (night shift), lalu ulangi.'
                      : s.outcome == 'no_indication'
                      ? 'Semua kelompok warna (${s.testCorrect}/${s.testTotal} gambar) terbaca dengan benar (Protan ${s.protanCorrect}/${s.protanTotal}, Deutan ${s.deutanCorrect}/${s.deutanTotal}, Tritan ${s.tritanCorrect}/${s.tritanTotal}). Bila perlu hasil resmi, tetap lakukan tes buta warna dengan buku Ishihara/D-15 di dokter mata.'
                      : 'Ada jawaban yang keliru pada kelompok warna: ${missedAxes.join(', ')}. Hasil dari layar ini perkiraan awal, bukan diagnosis, dan dipengaruhi pengaturan warna layar. Lakukan tes buta warna resmi (Ishihara atau Farnsworth D-15) di dokter mata.';
                  return ScreeningResultCard(
                    title: 'Hasil Tes Membedakan Warna (Tes Awal)',
                    status: status,
                    reliability: s.controlPassed
                        ? ReliabilityGrade.medium
                        : ReliabilityGrade.low,
                    reliabilityNote:
                        'Paham petunjuk: ${s.controlCorrect}/${s.controlTotal} gambar kontrol benar',
                    metrics: [
                      ScreeningMetricTile(
                        label: 'Skor Total',
                        value: '${s.testCorrect}/${s.testTotal}',
                        sublabel: 'Gambar tes',
                        accentColor: !s.controlPassed
                            ? AppColors.amber600
                            : s.outcome == 'no_indication'
                            ? AppColors.kemenkesGreen
                            : AppColors.triageRed,
                      ),
                      ScreeningMetricTile(
                        label: 'Protan / Deutan',
                        value:
                            '${s.protanCorrect}/${s.protanTotal} · ${s.deutanCorrect}/${s.deutanTotal}',
                        sublabel: 'Merah · Hijau',
                      ),
                      ScreeningMetricTile(
                        label: 'Tritan',
                        value: '${s.tritanCorrect}/${s.tritanTotal}',
                        sublabel: 'Biru-Kuning',
                      ),
                    ],
                    chart: BarComparisonChart(
                      title: 'Jawaban benar per kelompok warna (bukan hasil resmi)',
                      items: [
                        BarChartItem(
                          label: 'Gambar Kontrol',
                          value: s.controlCorrect.toDouble(),
                          maxValue: s.controlTotal.toDouble(),
                          valueText: '${s.controlCorrect}/${s.controlTotal}',
                          color: AppColors.navy800,
                        ),
                        BarChartItem(
                          label: 'Kelompok Merah (Protan)',
                          value: s.protanCorrect.toDouble(),
                          maxValue: s.protanTotal.toDouble(),
                          valueText: '${s.protanCorrect}/${s.protanTotal}',
                          color: AppColors.rose600,
                        ),
                        BarChartItem(
                          label: 'Kelompok Hijau (Deutan)',
                          value: s.deutanCorrect.toDouble(),
                          maxValue: s.deutanTotal.toDouble(),
                          valueText: '${s.deutanCorrect}/${s.deutanTotal}',
                          color: AppColors.emerald600,
                        ),
                        BarChartItem(
                          label: 'Kelompok Biru-Kuning (Tritan)',
                          value: s.tritanCorrect.toDouble(),
                          maxValue: s.tritanTotal.toDouble(),
                          valueText: '${s.tritanCorrect}/${s.tritanTotal}',
                          color: AppColors.sky600,
                        ),
                      ],
                    ),
                    interpretation: interp,
                    whenToSeeDoctor: 'Untuk syarat sekolah atau pekerjaan, atau bila warna tiba-tiba terlihat berbeda, periksakan ke dokter spesialis mata.',
                    shareableSummary: s.controlPassed
                        ? 'Tes membedakan warna BantuSehat (tes awal): ${s.testCorrect}/${s.testTotal} jawaban benar (P ${s.protanCorrect}/${s.protanTotal}, D ${s.deutanCorrect}/${s.deutanTotal}, T ${s.tritanCorrect}/${s.tritanTotal}).'
                        : null,
                    saving: _saving,
                    saveError: !s.controlPassed
                        ? 'Tidak disimpan.'
                        : _saveError,
                    onRetrySave: s.controlPassed ? () => _save(s) : null,
                    onRetake: _start,
                    appState: widget.appState,
                    chatHandoff: s.controlPassed
                        ? EarlyDetectionChatHandoff(
                            instrumentTab: 'color_vision',
                            instrumentLabel: 'Tes Membedakan Warna (12 Gambar)',
                            summary:
                                'Skor ${s.testCorrect}/${s.testTotal} (Protan ${s.protanCorrect}/${s.protanTotal}, Deutan ${s.deutanCorrect}/${s.deutanTotal}, Tritan ${s.tritanCorrect}/${s.tritanTotal})',
                            measurementId: _measurementId,
                          )
                        : null,
                  );
                },
              ),
            ],
            const SizedBox(height: 16),
            FrostedGlassCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Riwayat Tes Warna', style: AppTypography.titleMedium),
                  const SizedBox(height: 8),
                  if (_history.isEmpty)
                    Text(
                      'Belum ada riwayat tes warna.',
                      style: AppTypography.caption,
                    )
                  else
                    for (final item in _history.take(5))
                      ListTile(
                        contentPadding: EdgeInsets.zero,
                        title: Text(
                          'Tes warna (tes awal): ${item.result['plates_correct']}/${item.result['plates_total']} jawaban benar',
                          style: AppTypography.bodySmall.copyWith(
                            color: AppColors.textMain,
                          ),
                        ),
                        subtitle: Text(
                          item.measuredAt.toLocal().toString().substring(0, 16),
                          style: AppTypography.caption,
                        ),
                        trailing: IconButton(
                          tooltip: 'Hapus riwayat',
                          icon: const Icon(Icons.delete_outline_rounded),
                          onPressed: () async {
                            final messenger = ScaffoldMessenger.of(context);
                            try {
                              await widget.appState.deleteHealthMeasurement(
                                item.id,
                              );
                              await _loadHistory();
                            } catch (_) {
                              if (mounted) {
                                messenger.showSnackBar(
                                  const SnackBar(
                                    content: Text(
                                      'Riwayat belum dapat dihapus.',
                                    ),
                                  ),
                                );
                              }
                            }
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

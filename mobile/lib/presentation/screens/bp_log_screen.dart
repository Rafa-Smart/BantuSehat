import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/blood_pressure_log.dart';
import '../../domain/services/number_input.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';

class BpLogScreen extends StatefulWidget {
  final HealtyAppState appState;

  const BpLogScreen({super.key, required this.appState});

  @override
  State<BpLogScreen> createState() => _BpLogScreenState();
}

class _BpLogScreenState extends State<BpLogScreen> {
  final _sysCtrl = TextEditingController();
  final _diaCtrl = TextEditingController();
  final _pulseCtrl = TextEditingController();
  bool _saving = false;
  String? _saveError;
  String? _measurementId;
  ({int sys, int dia, int? pulse})? _submitted;
  bool _loading = true;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _sysCtrl.dispose();
    _diaCtrl.dispose();
    _pulseCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'blood_pressure_log',
        limit: 14,
      );
      if (mounted) {
        setState(() {
          _history = rows;
          _loading = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loading = false);
    }
  }

  // Alur setara bp-log-screen.tsx (web): validasi, simpan dengan ID tetap
  // (bisa diulang), lalu tampilkan kartu hasil dengan rata-rata riwayat.
  Future<void> _save() async {
    final sys = parseDecimalInput(_sysCtrl.text)?.round();
    final dia = parseDecimalInput(_diaCtrl.text)?.round();
    final pulse = parseDecimalInput(_pulseCtrl.text)?.round();
    final error = validateBloodPressure(sys, dia, pulse);
    if (error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error)));
      return;
    }
    final id = generateUuidV4();
    setState(() {
      _measurementId = id;
      _submitted = (sys: sys!, dia: dia!, pulse: pulse);
    });
    await _persist(id, sys!, dia!, pulse);
  }

  Future<void> _persist(String id, int sys, int dia, int? pulse) async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      final classification = classifyBloodPressure(sys, dia);
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'blood_pressure_log',
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: 'hbpm-1',
          algorithmVersion: 'perhi-esc-1',
          result: {
            'systolic_mmhg': sys,
            'diastolic_mmhg': dia,
            'pulse_bpm': ?pulse,
            'band': classification.band.key,
          },
        ),
      );
      await _loadHistory();
    } catch (_) {
      if (mounted) {
        setState(() => _saveError = 'Gagal menyimpan log tekanan darah.');
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _buildResult(({int sys, int dia, int? pulse}) submitted) {
    final cls = classifyBloodPressure(submitted.sys, submitted.dia);
    final readings = [
      for (final r in _history)
        if ((r.result['systolic_mmhg'] as num? ?? 0) > 0 &&
            (r.result['diastolic_mmhg'] as num? ?? 0) > 0)
          (
            systolic: (r.result['systolic_mmhg'] as num).toInt(),
            diastolic: (r.result['diastolic_mmhg'] as num).toInt(),
          ),
    ];
    final series = summarizeBpSeries(readings);
    final trend = readings
        .map((r) => r.systolic.toDouble())
        .toList()
        .reversed
        .toList();
    return ScreeningResultCard(
      title: cls.label,
      status: cls.status,
      reliability: ReliabilityGrade.high,
      metrics: [
        ScreeningMetricTile(
          label: 'Tekanan Darah',
          value: '${submitted.sys}/${submitted.dia} mmHg',
        ),
        ScreeningMetricTile(
          label: 'Rata-rata Riwayat',
          value: series.avgSystolic != null
              ? '${series.avgSystolic}/${series.avgDiastolic} mmHg'
              : '—',
        ),
        ScreeningMetricTile(
          label: 'Jumlah Catatan',
          value: '${series.count < 1 ? 1 : series.count}×',
        ),
      ],
      chart: trend.length >= 2
          ? SparklineTrendChart(title: 'Sistolik', values: trend, unit: 'mmHg')
          : Text(
              'Catat minimal 2 pengukuran untuk melihat grafik tren Sistolik.',
              style: AppTypography.caption,
            ),
      interpretation: cls.summary,
      whenToSeeDoctor: cls.isCrisis
          ? 'Segera ke IGD jika ≥180/120 mmHg bertahan atau disertai nyeri dada, sesak, atau lemah separuh tubuh.'
          : 'Bawa catatan 7 hari ke Puskesmas atau dokter bila rata-rata ≥135/85 mmHg.',
      shareableSummary:
          'Catatan Tensi: ${submitted.sys}/${submitted.dia} mmHg (${cls.label})',
      saving: _saving,
      saveError: _saveError,
      onRetrySave: _measurementId == null
          ? null
          : () => _persist(
              _measurementId!,
              submitted.sys,
              submitted.dia,
              submitted.pulse,
            ),
      onRetake: () => setState(() {
        _submitted = null;
        _saveError = null;
      }),
      appState: widget.appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'blood_pressure_log',
        instrumentLabel: 'Catatan Tekanan Darah',
        summary:
            'Tekanan darah ${submitted.sys}/${submitted.dia} mmHg (${cls.label}).',
        measurementId: _measurementId,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        title: 'Catatan Tekanan Darah',
        actions: const [ScreeningEvidenceButton(EvidenceTopic.bloodPressure)],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FrostedGlassCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Catat Pengukuran Baru', style: AppTypography.titleMedium),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _sysCtrl,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        decoration: const InputDecoration(
                          labelText: 'Sistolik (mmHg)',
                          hintText: 'Contoh: 120',
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextField(
                        controller: _diaCtrl,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        decoration: const InputDecoration(
                          labelText: 'Diastolik (mmHg)',
                          hintText: 'Contoh: 80',
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _pulseCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: const InputDecoration(
                    labelText: 'Nadi (BPM, opsional)',
                    hintText: 'Contoh: 72',
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _saving ? null : _save,
                    child: SkeletonLabel(
                      'Simpan Catatan Tekanan Darah',
                      busy: _saving,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (_submitted != null) ...[
            const SizedBox(height: 16),
            _buildResult(_submitted!),
          ],
          const SizedBox(height: 16),
          Text('Riwayat Terbaru', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_loading)
            const ContentSkeleton(count: 1)
          else if (_history.isEmpty)
            Text(
              'Belum ada catatan tekanan darah.',
              style: AppTypography.bodySmall,
            )
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(
                    Icons.monitor_heart_rounded,
                    color: Color(0xFFDC2626),
                  ),
                  title: Text(
                    '${r.result['systolic_mmhg'] ?? '-'}/${r.result['diastolic_mmhg'] ?? '-'} mmHg',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${_bandLabel(r.result)} • ${r.measuredAt.toString().substring(0, 16)}',
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  /// History rows may come from the web app, so classify from the stored numbers.
  String _bandLabel(Map<String, dynamic> result) {
    final sys = (result['systolic_mmhg'] as num?)?.toInt();
    final dia = (result['diastolic_mmhg'] as num?)?.toInt();
    if (sys == null || dia == null) return '';
    return classifyBloodPressure(sys, dia).label;
  }
}

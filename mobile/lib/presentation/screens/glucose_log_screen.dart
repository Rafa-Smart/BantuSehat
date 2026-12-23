import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/glucose_log.dart';
import '../../domain/services/js_number_format.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';
import '../widgets/healty_app_bar.dart';

class GlucoseLogScreen extends StatefulWidget {
  final HealtyAppState appState;

  const GlucoseLogScreen({super.key, required this.appState});

  @override
  State<GlucoseLogScreen> createState() => _GlucoseLogScreenState();
}

class _GlucoseLogScreenState extends State<GlucoseLogScreen> {
  final _glucoseCtrl = TextEditingController();
  GlucoseContext _context = GlucoseContext.fasting;
  String? _saveError;
  String? _measurementId;
  ({GlucoseContext ctx, double val})? _submitted;
  bool _saving = false;
  bool _loading = true;
  List<HealthMeasurementEntity> _history = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _glucoseCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'glucose_log',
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

  // Alur dan data setara glucose-log-screen.tsx (web).
  Future<void> _save() async {
    final value = double.tryParse(
      _glucoseCtrl.text.trim().replaceAll(',', '.'),
    );
    final error = validateGlucose(_context, value);
    if (error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error)));
      return;
    }
    final id = generateUuidV4();
    setState(() {
      _measurementId = id;
      _submitted = (ctx: _context, val: value!);
    });
    await _persist(id, _context, value!);
  }

  Future<void> _persist(String id, GlucoseContext ctx, double val) async {
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'glucose_log',
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: 'perkeni-1',
          algorithmVersion: 'perkeni-ada-1',
          result: ctx == GlucoseContext.hba1c
              ? {'context': ctx.key, 'hba1c_pct': val}
              : {'context': ctx.key, 'glucose_mg_dl': val},
        ),
      );
      await _loadHistory();
    } catch (_) {
      if (mounted) {
        setState(() => _saveError = 'Gagal menyimpan log gula darah.');
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _buildResult(({GlucoseContext ctx, double val}) submitted) {
    final cls = classifyGlucose(submitted.ctx, submitted.val);
    final unit = submitted.ctx == GlucoseContext.hba1c ? '%' : 'mg/dL';
    final valueText = formatJsNumber(submitted.val);
    final trend = [
      for (final r in _history)
        if (((r.result['glucose_mg_dl'] as num?) ?? 0) > 0)
          (r.result['glucose_mg_dl'] as num).toDouble(),
    ].reversed.toList();
    return ScreeningResultCard(
      title: cls.label,
      status: cls.status,
      reliability: ReliabilityGrade.high,
      metrics: [
        ScreeningMetricTile(
          label: submitted.ctx.label,
          value: '$valueText $unit',
        ),
        ScreeningMetricTile(label: 'Kategori', value: _bandKey(cls.band)),
      ],
      chart: trend.length >= 2
          ? SparklineTrendChart(
              title: 'Gula Darah',
              values: trend,
              unit: 'mg/dL',
            )
          : Text(
              'Catat minimal 2 pengukuran untuk melihat grafik tren Gula Darah.',
              style: AppTypography.caption,
            ),
      interpretation: cls.summary,
      whenToSeeDoctor: cls.isHypoglycemia
          ? 'Segera tangani hipoglikemia; ke IGD jika gejala berat atau kesadaran menurun.'
          : 'Konsultasikan ke dokter bila melewati ambang prediabetes/diabetes atau ada gejala poliuria/polidipsia.',
      shareableSummary:
          'Log Gula (${submitted.ctx.label}): $valueText (${cls.label})',
      saving: _saving,
      saveError: _saveError,
      onRetrySave: _measurementId == null
          ? null
          : () => _persist(_measurementId!, submitted.ctx, submitted.val),
      onRetake: () => setState(() {
        _submitted = null;
        _saveError = null;
      }),
      appState: widget.appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'glucose_log',
        instrumentLabel: 'Log Gula Darah',
        summary: '${submitted.ctx.label} $valueText: ${cls.label}.',
        measurementId: _measurementId,
      ),
    );
  }

  /// Nilai kategori seperti di web (`cls.band`, snake_case).
  String _bandKey(GlucoseBand band) => switch (band) {
    GlucoseBand.diabetesRange => 'diabetes_range',
    _ => band.name,
  };

  String _historyTitle(Map<String, dynamic> result) {
    if (result['context'] == 'hba1c') {
      return 'HbA1c ${result['hba1c_pct'] ?? '-'}%';
    }
    return '${result['glucose_mg_dl'] ?? '-'} mg/dL (${_contextLabel(result['context'])})';
  }

  String _contextLabel(Object? key) {
    for (final c in GlucoseContext.values) {
      if (c.key == key) return c.label;
    }
    return '-';
  }

  String _historyBand(Map<String, dynamic> result) {
    final value = ((result['hba1c_pct'] ?? result['glucose_mg_dl']) as num?)
        ?.toDouble();
    if (value == null) return '';
    for (final c in GlucoseContext.values) {
      if (c.key == result['context']) return classifyGlucose(c, value).label;
    }
    return '';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        actions: const [ScreeningEvidenceButton(EvidenceTopic.glucose)],
        title: Text('Log Gula Darah & HbA1c', style: AppTypography.titleLarge),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FrostedGlassCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Catat Gula Darah', style: AppTypography.titleMedium),
                const SizedBox(height: 10),
                DropdownButtonFormField<GlucoseContext>(
                  initialValue: _context,
                  decoration: const InputDecoration(
                    labelText: 'Jenis Pemeriksaan',
                  ),
                  items: [
                    for (final c in GlucoseContext.values)
                      DropdownMenuItem(value: c, child: Text(c.label)),
                  ],
                  onChanged: (v) =>
                      setState(() => _context = v ?? GlucoseContext.fasting),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _glucoseCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: InputDecoration(
                    labelText: _context == GlucoseContext.hba1c
                        ? 'HbA1c (%)'
                        : 'Gula Darah (mg/dL)',
                    hintText: _context == GlucoseContext.hba1c ? '5,6' : '95',
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _saving ? null : _save,
                    child: SkeletonLabel(
                      'Simpan Catatan Gula Darah',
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
              'Belum ada catatan gula darah.',
              style: AppTypography.bodySmall,
            )
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(
                    Icons.water_drop_rounded,
                    color: Color(0xFF0284C7),
                  ),
                  title: Text(
                    _historyTitle(r.result),
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${_historyBand(r.result)} • ${r.measuredAt.toString().substring(0, 16)}',
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

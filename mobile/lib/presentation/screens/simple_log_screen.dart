import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/number_input.dart';
import '../state/healty_app_state.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/screening_charts.dart';
import '../widgets/screening_flow_shell.dart';
import 'simple_log_configs.dart';

/// Catatan satu angka (suhu, SpO2, tidur): input bebas, hasil awam, riwayat, grafik.
/// Setara `simple-log-screen.tsx` web.
class SimpleLogScreen extends StatefulWidget {
  final HealtyAppState appState;
  final SimpleLogConfig config;

  const SimpleLogScreen({
    super.key,
    required this.appState,
    required this.config,
  });

  @override
  State<SimpleLogScreen> createState() => _SimpleLogScreenState();
}

class _SimpleLogScreenState extends State<SimpleLogScreen> {
  final _mainCtrl = TextEditingController();
  final _extraCtrl = TextEditingController();
  bool _saving = false;
  bool _loading = true;
  String? _error;
  String? _measurementId;
  ({double value, double? extra})? _submitted;
  List<HealthMeasurementEntity> _history = const [];

  SimpleLogConfig get _c => widget.config;

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  @override
  void dispose() {
    _mainCtrl.dispose();
    _extraCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: _c.instrument,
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

  Future<void> _save() async {
    final main = checkNumber(
      _mainCtrl.text,
      label: _c.field.label,
      unit: _c.field.unit,
      min: _c.field.min,
      max: _c.field.max,
    );
    if (main.error != null) return setState(() => _error = main.error);
    double? extra;
    final ex = _c.extra;
    if (ex != null && _extraCtrl.text.trim().isNotEmpty) {
      final r = checkNumber(
        _extraCtrl.text,
        label: ex.label,
        unit: ex.unit,
        min: ex.min,
        max: ex.max,
      );
      if (r.error != null) return setState(() => _error = r.error);
      extra = r.value;
    }
    final id = generateUuidV4();
    setState(() {
      _measurementId = id;
      _submitted = (value: main.value!, extra: extra);
    });
    await _persist(id, main.value!, extra);
  }

  Future<void> _persist(String id, double value, double? extra) async {
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: _c.instrument,
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: _c.protocol,
          algorithmVersion: 'bantusehat-rule-1',
          result: _c.buildResult(value, extra),
        ),
      );
      await _loadHistory();
    } catch (_) {
      if (mounted) setState(() => _error = 'Gagal menyimpan catatan.');
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _field(
    SimpleLogField f,
    TextEditingController ctrl, {
    bool optional = false,
  }) {
    return TextField(
      controller: ctrl,
      keyboardType: const TextInputType.numberWithOptions(decimal: true),
      decoration: InputDecoration(
        labelText:
            '${f.label} (${f.unit})${optional ? ', boleh dikosongkan' : ''}',
        hintText: 'Contoh: ${f.example}',
      ),
    );
  }

  Widget _result(({double value, double? extra}) s) {
    final cls = _c.classify(s.value);
    final trend = [
      for (final r in _history)
        if ((r.result[_c.resultKey] as num? ?? 0) > 0)
          (r.result[_c.resultKey] as num).toDouble(),
    ].reversed.toList();
    return ScreeningResultCard(
      title: cls.label,
      status: cls.status,
      reliability: ReliabilityGrade.high,
      metrics: [
        ScreeningMetricTile(
          label: _c.field.label,
          value: '${s.value} ${_c.field.unit}',
        ),
      ],
      chart: trend.length >= 2
          ? SparklineTrendChart(
              title: _c.field.label,
              values: trend,
              unit: _c.field.unit,
            )
          : Text(
              'Catat minimal 2 pengukuran untuk melihat grafik tren ${_c.field.label}.',
              style: AppTypography.caption,
            ),
      interpretation: cls.summary,
      whenToSeeDoctor: cls.whenToSeeDoctor,
      shareableSummary:
          '${_c.title}: ${s.value} ${_c.field.unit} (${cls.label})',
      saving: _saving,
      saveError: _error,
      onRetrySave: _measurementId == null
          ? null
          : () => _persist(_measurementId!, s.value, s.extra),
      onRetake: () => setState(() {
        _submitted = null;
        _error = null;
      }),
      appState: widget.appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: _c.instrument,
        instrumentLabel: _c.title,
        summary: '${_c.field.label} ${s.value} ${_c.field.unit}: ${cls.label}.',
        measurementId: _measurementId,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final submitted = _submitted;
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(title: _c.title),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          FrostedGlassCard(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(_c.description, style: AppTypography.bodySmall),
                const SizedBox(height: 12),
                _field(_c.field, _mainCtrl),
                if (_c.extra != null) ...[
                  const SizedBox(height: 10),
                  _field(_c.extra!, _extraCtrl, optional: true),
                ],
                if (_error != null && submitted == null) ...[
                  const SizedBox(height: 10),
                  Text(
                    _error!,
                    style: const TextStyle(
                      color: Color(0xFFBE123C),
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _saving ? null : _save,
                    child: SkeletonLabel(
                      'Catat & Lihat Artinya',
                      busy: _saving,
                    ),
                  ),
                ),
              ],
            ),
          ),
          if (submitted != null) ...[
            const SizedBox(height: 16),
            _result(submitted),
          ],
          const SizedBox(height: 16),
          Text('Riwayat Terbaru', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_loading)
            const ContentSkeleton(count: 1)
          else if (_history.isEmpty)
            Text(
              'Belum ada ${_c.title.toLowerCase()}.',
              style: AppTypography.bodySmall,
            )
          else
            ..._history.map((r) {
              final v = (r.result[_c.resultKey] as num?)?.toDouble();
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(
                    _c.primaryText(r.result),
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${v == null ? '' : '${_c.classify(v).label} • '}${r.measuredAt.toString().substring(0, 16)}',
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/glucose_log.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/health_log_result_banner.dart';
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
  GlucoseClassification? _lastResult;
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
        limit: 20,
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
    final value = double.tryParse(
      _glucoseCtrl.text.trim().replaceAll(',', '.'),
    );
    final error = validateGlucose(_context, value);
    if (error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error)));
      return;
    }
    setState(() => _saving = true);
    try {
      final classification = classifyGlucose(_context, value!);
      final isHba1c = _context == GlucoseContext.hba1c;
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'glucose_log',
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: 'glucose-log-1',
          algorithmVersion: 'perkeni-2021',
          result: {
            'context': _context.key,
            if (isHba1c) 'hba1c_pct': value else 'glucose_mg_dl': value,
            'band': classification.band.name,
          },
        ),
      );
      _glucoseCtrl.clear();
      if (mounted) setState(() => _lastResult = classification);
      await _loadHistory();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Gagal menyimpan: $e')));
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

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
          if (_lastResult != null) ...[
            const SizedBox(height: 16),
            HealthLogResultBanner(
              status: _lastResult!.status,
              label: _lastResult!.label,
              summary: _lastResult!.summary,
            ),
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

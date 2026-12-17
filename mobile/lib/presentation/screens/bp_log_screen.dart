import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/blood_pressure_log.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/health_log_result_banner.dart';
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
  BpClassification? _lastResult;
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
    final sys = int.tryParse(_sysCtrl.text.trim());
    final dia = int.tryParse(_diaCtrl.text.trim());
    final pulse = int.tryParse(_pulseCtrl.text.trim());
    final error = validateBloodPressure(sys, dia, pulse);
    if (error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error)));
      return;
    }
    setState(() => _saving = true);
    try {
      final classification = classifyBloodPressure(sys!, dia!);
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: generateUuidV4(),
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
      _sysCtrl.clear();
      _diaCtrl.clear();
      _pulseCtrl.clear();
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

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        actions: const [ScreeningEvidenceButton(EvidenceTopic.bloodPressure)],
        title: Text('Log Tekanan Darah', style: AppTypography.titleLarge),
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
                Text('Catat Pengukuran Baru', style: AppTypography.titleMedium),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _sysCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Sistolik (mmHg)',
                          hintText: '120',
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextField(
                        controller: _diaCtrl,
                        keyboardType: TextInputType.number,
                        decoration: const InputDecoration(
                          labelText: 'Diastolik (mmHg)',
                          hintText: '80',
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _pulseCtrl,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(
                    labelText: 'Nadi (BPM, opsional)',
                    hintText: '72',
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

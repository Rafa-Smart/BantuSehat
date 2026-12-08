import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class BpLogScreen extends StatefulWidget {
  final HealtyAppState appState;

  const BpLogScreen({super.key, required this.appState});

  @override
  State<BpLogScreen> createState() => _BpLogScreenState();
}

class _BpLogScreenState extends State<BpLogScreen> {
  final _repo = ServiceLocator.healthMeasurementRepository();
  final _sysCtrl = TextEditingController();
  final _diaCtrl = TextEditingController();
  final _pulseCtrl = TextEditingController();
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
    _sysCtrl.dispose();
    _diaCtrl.dispose();
    _pulseCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await _repo.getHistory(instrumentId: 'bp_log', limit: 20);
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

  String _classifyBp(int sys, int dia) {
    if (sys >= 180 || dia >= 120) return 'Krisis Hipertensi — Segera ke IGD';
    if (sys >= 140 || dia >= 90) return 'Hipertensi Tingkat 2';
    if (sys >= 130 || dia >= 80) return 'Hipertensi Tingkat 1';
    if (sys >= 120 && dia < 80) return 'Meningkat (Elevated)';
    if (sys < 90 || dia < 60) return 'Tekanan Darah Rendah';
    return 'Normal';
  }

  Future<void> _save() async {
    final sys = int.tryParse(_sysCtrl.text.trim());
    final dia = int.tryParse(_diaCtrl.text.trim());
    final pulse = int.tryParse(_pulseCtrl.text.trim());
    if (sys == null || dia == null || sys < 50 || sys > 260 || dia < 30 || dia > 160) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Masukkan nilai sistolik & diastolik yang valid.')),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      final category = _classifyBp(sys, dia);
      await _repo.save(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'bp_log',
          sourceType: 'manual_entry',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          protocolVersion: 'bp-log-1.0',
          algorithmVersion: 'aha-2017',
          result: {
            'systolic_mmhg': sys,
            'diastolic_mmhg': dia,
            'pulse_bpm': ?pulse,
            'category': category,
          },
        ),
      );
      _sysCtrl.clear();
      _diaCtrl.clear();
      _pulseCtrl.clear();
      await _loadHistory();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Tersimpan ($sys/$dia mmHg · $category).')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal menyimpan: $e')),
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
                    child: Text(_saving ? 'Menyimpan...' : 'Simpan Catatan Tekanan Darah'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          Text('Riwayat Terbaru', style: AppTypography.titleMedium),
          const SizedBox(height: 8),
          if (_loading)
            const LinearProgressIndicator()
          else if (_history.isEmpty)
            Text('Belum ada catatan tekanan darah.', style: AppTypography.bodySmall)
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(Icons.monitor_heart_rounded, color: Color(0xFFDC2626)),
                  title: Text(
                    '${r.result['systolic_mmhg'] ?? '-'}/${r.result['diastolic_mmhg'] ?? '-'} mmHg',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text('${r.result['category'] ?? ''} • ${r.measuredAt.toString().substring(0, 16)}'),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

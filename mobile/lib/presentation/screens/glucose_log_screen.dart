import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class GlucoseLogScreen extends StatefulWidget {
  final HealtyAppState appState;

  const GlucoseLogScreen({super.key, required this.appState});

  @override
  State<GlucoseLogScreen> createState() => _GlucoseLogScreenState();
}

class _GlucoseLogScreenState extends State<GlucoseLogScreen> {
  final _repo = ServiceLocator.healthMeasurementRepository();
  final _glucoseCtrl = TextEditingController();
  final _hba1cCtrl = TextEditingController();
  String _contextType = 'fasting';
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
    _hba1cCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await _repo.getHistory(instrumentId: 'glucose_log', limit: 20);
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

  String _classifyGlucose(double mgDl, String ctx) {
    if (mgDl < 70) return 'Hipoglikemia (< 70 mg/dL)';
    if (ctx == 'fasting') {
      if (mgDl >= 126) return 'Tinggi (Suspek Diabetes Puasa)';
      if (mgDl >= 100) return 'Pradiabetes (GDP 100–125)';
      return 'Normal Puasa';
    }
    if (mgDl >= 200) return 'Sangat Tinggi (>= 200 mg/dL)';
    if (mgDl >= 140) return 'Meningkat (140–199 mg/dL)';
    return 'Normal';
  }

  Future<void> _save() async {
    final glucose = double.tryParse(_glucoseCtrl.text.trim().replaceAll(',', '.'));
    final hba1c = double.tryParse(_hba1cCtrl.text.trim().replaceAll(',', '.'));
    if (glucose == null || glucose < 20 || glucose > 800) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Masukkan kadar gula darah (mg/dL) yang valid.')),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      final category = _classifyGlucose(glucose, _contextType);
      await _repo.save(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'glucose_log',
          sourceType: 'manual_entry',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          protocolVersion: 'glucose-log-1.0',
          algorithmVersion: 'perkeni-2021',
          result: {
            'glucose_mg_dl': glucose,
            'context': _contextType,
            'hba1c_percent': ?hba1c,
            'category': category,
          },
        ),
      );
      _glucoseCtrl.clear();
      _hba1cCtrl.clear();
      await _loadHistory();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Tersimpan (${glucose.toStringAsFixed(0)} mg/dL · $category).')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text('Gagal menyimpan: $e')));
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
                DropdownButtonFormField<String>(
                  initialValue: _contextType,
                  decoration: const InputDecoration(labelText: 'Waktu Pengukuran'),
                  items: const [
                    DropdownMenuItem(value: 'fasting', child: Text('Puasa (min. 8 jam)')),
                    DropdownMenuItem(value: 'postprandial', child: Text('2 Jam Setelah Makan')),
                    DropdownMenuItem(value: 'random', child: Text('Sewaktu (GDS)')),
                  ],
                  onChanged: (v) => setState(() => _contextType = v ?? 'fasting'),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _glucoseCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(
                    labelText: 'Gula Darah (mg/dL)',
                    hintText: '95',
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _hba1cCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(
                    labelText: 'HbA1c (%, opsional)',
                    hintText: '5.6',
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _saving ? null : _save,
                    child: Text(_saving ? 'Menyimpan...' : 'Simpan Catatan Gula Darah'),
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
            Text('Belum ada catatan gula darah.', style: AppTypography.bodySmall)
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(Icons.water_drop_rounded, color: Color(0xFF0284C7)),
                  title: Text(
                    '${r.result['glucose_mg_dl'] ?? '-'} mg/dL (${r.result['context'] ?? '-'})',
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

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class AnthropometryScreen extends StatefulWidget {
  final HealtyAppState appState;

  const AnthropometryScreen({super.key, required this.appState});

  @override
  State<AnthropometryScreen> createState() => _AnthropometryScreenState();
}

class _AnthropometryScreenState extends State<AnthropometryScreen> {
  final _repo = ServiceLocator.healthMeasurementRepository();
  final _weightCtrl = TextEditingController();
  final _heightCtrl = TextEditingController();
  final _waistCtrl = TextEditingController();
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
    _weightCtrl.dispose();
    _heightCtrl.dispose();
    _waistCtrl.dispose();
    super.dispose();
  }

  Future<void> _loadHistory() async {
    try {
      final rows = await _repo.getHistory(instrumentId: 'anthropometry', limit: 20);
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

  String _classifyBmiAsiaPacific(double bmi) {
    if (bmi < 18.5) return 'Berat Badan Kurang';
    if (bmi < 23.0) return 'Normal (WHO Asia-Pasifik)';
    if (bmi < 25.0) return 'Berisiko / Overweight (23.0–24.9)';
    if (bmi < 30.0) return 'Obesitas I (25.0–29.9)';
    return 'Obesitas II (>= 30.0)';
  }

  Future<void> _save() async {
    final w = double.tryParse(_weightCtrl.text.trim().replaceAll(',', '.'));
    final h = double.tryParse(_heightCtrl.text.trim().replaceAll(',', '.'));
    final waist = double.tryParse(_waistCtrl.text.trim().replaceAll(',', '.'));
    if (w == null || h == null || w < 20 || w > 300 || h < 80 || h > 250) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Masukkan berat (kg) dan tinggi (cm) yang valid.')),
      );
      return;
    }
    final hm = h / 100.0;
    final bmi = double.parse((w / (hm * hm)).toStringAsFixed(1));
    final category = _classifyBmiAsiaPacific(bmi);
    setState(() => _saving = true);
    try {
      await _repo.save(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'anthropometry',
          sourceType: 'manual_entry',
          measuredAt: DateTime.now(),
          qualityStatus: 'indicative',
          protocolVersion: 'anthropometry-1.0',
          algorithmVersion: 'who-wpro-2000',
          result: {
            'weight_kg': w,
            'height_cm': h,
            'waist_cm': ?waist,
            'bmi': bmi,
            'category': category,
          },
        ),
      );
      _weightCtrl.clear();
      _heightCtrl.clear();
      _waistCtrl.clear();
      await _loadHistory();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Tersimpan (BMI $bmi · $category).')),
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
        title: Text('Antropometri & BMI Asia-Pasifik', style: AppTypography.titleLarge),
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
                Text('Hitung BMI (WHO WPRO Asia-Pasifik)', style: AppTypography.titleMedium),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _weightCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'Berat (kg)', hintText: '65'),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextField(
                        controller: _heightCtrl,
                        keyboardType: const TextInputType.numberWithOptions(decimal: true),
                        decoration: const InputDecoration(labelText: 'Tinggi (cm)', hintText: '170'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _waistCtrl,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(
                    labelText: 'Lingkar Pinggang (cm, opsional)',
                    hintText: '82',
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _saving ? null : _save,
                    child: Text(_saving ? 'Menyimpan...' : 'Hitung & Simpan Antropometri'),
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
            Text('Belum ada catatan antropometri.', style: AppTypography.bodySmall)
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(Icons.straighten_rounded, color: Color(0xFF0F766E)),
                  title: Text(
                    'BMI ${r.result['bmi'] ?? '-'} (${r.result['weight_kg'] ?? '-'} kg / ${r.result['height_cm'] ?? '-'} cm)',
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

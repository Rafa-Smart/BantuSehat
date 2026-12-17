import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/anthropometry.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/health_log_result_banner.dart';
import '../widgets/healty_app_bar.dart';

class AnthropometryScreen extends StatefulWidget {
  final HealtyAppState appState;

  const AnthropometryScreen({super.key, required this.appState});

  @override
  State<AnthropometryScreen> createState() => _AnthropometryScreenState();
}

class _AnthropometryScreenState extends State<AnthropometryScreen> {
  final _weightCtrl = TextEditingController();
  final _heightCtrl = TextEditingController();
  final _waistCtrl = TextEditingController();
  BiologicalSex _sex = BiologicalSex.male;
  AnthropometryResult? _lastResult;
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
      final rows = await widget.appState.getHealthMeasurementHistory(
        instrumentId: 'anthropometry',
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
    final w = double.tryParse(_weightCtrl.text.trim().replaceAll(',', '.'));
    final h = double.tryParse(_heightCtrl.text.trim().replaceAll(',', '.'));
    final waist = double.tryParse(_waistCtrl.text.trim().replaceAll(',', '.'));
    final error = validateAnthropometry(
      weightKg: w,
      heightCm: h,
      waistCm: waist,
    );
    if (error != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(error)));
      return;
    }
    final evaluation = evaluateAnthropometry(
      weightKg: w!,
      heightCm: h!,
      waistCm: waist,
      sex: _sex,
    );
    setState(() => _saving = true);
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: generateUuidV4(),
          instrumentId: 'anthropometry',
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: 'who-wpro-1',
          algorithmVersion: 'kemenkes-1',
          result: {
            'weight_kg': w,
            'height_cm': h,
            'bmi': evaluation.bmi,
            'waist_cm': ?waist,
            'sex': _sex.name,
            'category': evaluation.category.name,
          },
        ),
      );
      _weightCtrl.clear();
      _heightCtrl.clear();
      _waistCtrl.clear();
      if (mounted) setState(() => _lastResult = evaluation);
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

  String _historyCategory(Map<String, dynamic> result) {
    final w = (result['weight_kg'] as num?)?.toDouble();
    final h = (result['height_cm'] as num?)?.toDouble();
    if (w == null || h == null || h <= 0) return '';
    final waist = (result['waist_cm'] as num?)?.toDouble();
    final sex = BiologicalSex.values
        .where((s) => s.name == result['sex'])
        .firstOrNull;
    return evaluateAnthropometry(
      weightKg: w,
      heightCm: h,
      waistCm: waist,
      sex: sex,
    ).categoryLabel;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        actions: const [ScreeningEvidenceButton(EvidenceTopic.anthropometry)],
        title: Text(
          'Antropometri Dewasa (IMT & Lingkar Perut)',
          style: AppTypography.titleLarge,
        ),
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
                Text(
                  'Hitung BMI (WHO WPRO Asia-Pasifik)',
                  style: AppTypography.titleMedium,
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _weightCtrl,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        decoration: const InputDecoration(
                          labelText: 'Berat (kg)',
                          hintText: '65',
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: TextField(
                        controller: _heightCtrl,
                        keyboardType: const TextInputType.numberWithOptions(
                          decimal: true,
                        ),
                        decoration: const InputDecoration(
                          labelText: 'Tinggi (cm)',
                          hintText: '170',
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _waistCtrl,
                  keyboardType: const TextInputType.numberWithOptions(
                    decimal: true,
                  ),
                  decoration: const InputDecoration(
                    labelText: 'Lingkar Perut (cm, opsional)',
                    hintText: '82',
                  ),
                ),
                const SizedBox(height: 10),
                DropdownButtonFormField<BiologicalSex>(
                  initialValue: _sex,
                  decoration: const InputDecoration(
                    labelText: 'Jenis Kelamin (untuk ambang lingkar perut)',
                  ),
                  items: const [
                    DropdownMenuItem(
                      value: BiologicalSex.male,
                      child: Text('Laki-laki (≥90 cm)'),
                    ),
                    DropdownMenuItem(
                      value: BiologicalSex.female,
                      child: Text('Perempuan (≥80 cm)'),
                    ),
                  ],
                  onChanged: (v) =>
                      setState(() => _sex = v ?? BiologicalSex.male),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: FilledButton(
                    onPressed: _saving ? null : _save,
                    child: SkeletonLabel(
                      'Hitung & Simpan Antropometri',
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
              label: _lastResult!.categoryLabel,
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
              'Belum ada catatan antropometri.',
              style: AppTypography.bodySmall,
            )
          else
            ..._history.map(
              (r) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: const Icon(
                    Icons.straighten_rounded,
                    color: Color(0xFF0F766E),
                  ),
                  title: Text(
                    'BMI ${r.result['bmi'] ?? '-'} (${r.result['weight_kg'] ?? '-'} kg / ${r.result['height_cm'] ?? '-'} cm)',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                  subtitle: Text(
                    '${_historyCategory(r.result)} • ${r.measuredAt.toString().substring(0, 16)}',
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}

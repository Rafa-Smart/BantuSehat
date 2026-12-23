import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/utils/uuid_v4.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/services/anthropometry.dart';
import '../../domain/services/js_number_format.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/screening_flow_shell.dart';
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
  String? _saveError;
  String? _measurementId;
  ({double w, double h, double? waist, BiologicalSex sex})? _submitted;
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
    final id = generateUuidV4();
    setState(() {
      _measurementId = id;
      _submitted = (w: w!, h: h!, waist: waist, sex: _sex);
    });
    await _persist(id, _submitted!);
  }

  // Data dan alur setara anthropometry-screen.tsx (web).
  Future<void> _persist(
    String id,
    ({double w, double h, double? waist, BiologicalSex sex}) input,
  ) async {
    final evaluation = evaluateAnthropometry(
      weightKg: input.w,
      heightCm: input.h,
      waistCm: input.waist,
      sex: input.sex,
    );
    setState(() {
      _saving = true;
      _saveError = null;
    });
    try {
      await widget.appState.saveHealthMeasurement(
        HealthMeasurementEntity(
          id: id,
          instrumentId: 'anthropometry',
          sourceType: 'manual',
          measuredAt: DateTime.now(),
          qualityStatus: 'manual',
          protocolVersion: 'who-wpro-1',
          algorithmVersion: 'kemenkes-1',
          result: {
            'weight_kg': input.w,
            'height_cm': input.h,
            'bmi': evaluation.bmi,
            'sex': input.sex.name,
            'category': evaluation.category.name,
            'waist_cm': ?input.waist,
          },
        ),
      );
      await _loadHistory();
    } catch (_) {
      if (mounted) {
        setState(() => _saveError = 'Gagal menyimpan data antropometri.');
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _buildResult(
    ({double w, double h, double? waist, BiologicalSex sex}) input,
  ) {
    final res = evaluateAnthropometry(
      weightKg: input.w,
      heightCm: input.h,
      waistCm: input.waist,
      sex: input.sex,
    );
    return ScreeningResultCard(
      title: res.categoryLabel,
      status: res.status,
      reliability: ReliabilityGrade.high,
      metrics: [
        ScreeningMetricTile(
          label: 'IMT',
          value: '${formatJsNumber(res.bmi)} kg/m²',
        ),
        ScreeningMetricTile(
          label: 'Obesitas Sentral',
          value: res.centralObesity == null
              ? 'Belum diisi'
              : res.centralObesity!
              ? 'Ya'
              : 'Tidak',
        ),
      ],
      interpretation: res.summary,
      whenToSeeDoctor: 'Bila IMT ≥25 atau ada obesitas sentral, pertimbangkan cek tekanan darah, gula darah, dan profil lipid di Posbindu/Puskesmas.',
      shareableSummary: res.summary,
      saving: _saving,
      saveError: _saveError,
      onRetrySave: _measurementId == null
          ? null
          : () => _persist(_measurementId!, input),
      onRetake: () => setState(() {
        _submitted = null;
        _saveError = null;
      }),
      appState: widget.appState,
      chatHandoff: EarlyDetectionChatHandoff(
        instrumentTab: 'anthropometry',
        instrumentLabel: 'Antropometri',
        summary: res.summary,
        measurementId: _measurementId,
      ),
    );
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

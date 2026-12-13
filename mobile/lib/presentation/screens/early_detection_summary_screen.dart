import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../state/healty_app_state.dart';

class EarlyDetectionSummaryScreen extends StatefulWidget {
  final HealtyAppState appState;

  const EarlyDetectionSummaryScreen({super.key, required this.appState});

  @override
  State<EarlyDetectionSummaryScreen> createState() =>
      _EarlyDetectionSummaryScreenState();
}

class _EarlyDetectionSummaryScreenState
    extends State<EarlyDetectionSummaryScreen> {
  bool _loading = true;
  final Map<String, List<HealthMeasurementEntity>> _byInstrument = {};

  static const _instruments = <String, String>{
    'blood_pressure_log': 'Tekanan Darah',
    'glucose_log': 'Gula Darah & HbA1c',
    'anthropometry': 'Antropometri & BMI',
    'fetal_movement': 'Gerakan Janin',
    'heart_rate_ppg': 'Detak Jantung',
    'visual_acuity': 'Ketajaman Penglihatan',
    'hearing_screening': 'Pendengaran Nada Murni',
    'cognitive_screening': 'Skrining Kognitif',
    'spiral_drawing': 'Spiral Archimedes',
    'finger_tapping': 'Finger Tapping',
    'balance_romberg': 'Keseimbangan Romberg',
    'hand_tremor': 'Tremor Tangan (IMU)',
  };

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    final entries = await Future.wait(
      _instruments.keys.map((id) async {
        try {
          final rows = await widget.appState.getHealthMeasurementHistory(instrumentId: id, limit: 3);
          return MapEntry(id, rows);
        } catch (_) {
          return MapEntry(id, const <HealthMeasurementEntity>[]);
        }
      }),
    );
    if (!mounted) return;
    setState(() {
      _byInstrument
        ..clear()
        ..addEntries(entries);
      _loading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final recorded = _byInstrument.entries.where((e) => e.value.isNotEmpty).toList();
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Text('Ringkasan Deteksi Dini', style: AppTypography.titleLarge),
        backgroundColor: Colors.transparent,
        elevation: 0,
        actions: [
          IconButton(
            tooltip: 'Muat ulang',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _loadAll,
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                FrostedGlassCard(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('RINGKASAN LINTAS DOMAIN', style: AppTypography.eyebrow),
                      const SizedBox(height: 4),
                      Text(
                        '${recorded.length} dari ${_instruments.length} instrumen memiliki catatan',
                        style: AppTypography.titleMedium,
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Ringkasan ini membantu Anda menunjukkan tren pengukuran mandiri kepada tenaga kesehatan saat konsultasi.',
                        style: AppTypography.bodySmall,
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                if (recorded.isEmpty)
                  FrostedGlassCard(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      'Belum ada catatan pengukuran mandiri. Mulai dari salah satu modul di Laboratorium Deteksi Dini.',
                      style: AppTypography.bodySmall,
                    ),
                  )
                else
                  ...recorded.map((entry) {
                    final latest = entry.value.first;
                    final label = _instruments[entry.key] ?? entry.key;
                    return Card(
                      margin: const EdgeInsets.only(bottom: 10),
                      child: ListTile(
                        leading: const Icon(Icons.fact_check_rounded, color: AppColors.navy800),
                        title: Text(label, style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(
                          'Terakhir: ${latest.measuredAt.toString().substring(0, 16)}\n${latest.result.entries.take(3).map((e) => '${e.key}: ${e.value}').join(' · ')}',
                        ),
                      ),
                    );
                  }),
              ],
            ),
    );
  }
}

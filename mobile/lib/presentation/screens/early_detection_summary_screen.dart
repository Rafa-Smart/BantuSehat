import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/health_measurement_entity.dart';
import '../../domain/entities/soap_save_entities.dart';
import '../../domain/services/early_detection/early_detection_instruments.dart';
import '../../domain/services/early_detection/measurement_plain_summary.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/save_to_soap_sheet.dart';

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

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() => _loading = true);
    final entries = await Future.wait(
      earlyDetectionInstruments.keys.map((id) async {
        try {
          final rows = await widget.appState.getHealthMeasurementHistory(
            instrumentId: id,
            limit: 1,
          );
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
    final recorded = _byInstrument.entries
        .where((e) => e.value.isNotEmpty)
        .toList();
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: HealtyAppBar(
        title: Text('Ringkasan Deteksi Dini', style: AppTypography.titleLarge),
        backgroundColor: Colors.transparent,
        elevation: 0,
        actions: [
          const ScreeningEvidenceButton.overview(),
          IconButton(
            tooltip: 'Muat ulang',
            icon: const Icon(Icons.refresh_rounded),
            onPressed: _loading ? null : _loadAll,
          ),
        ],
      ),
      body: _loading
          ? const Center(
              child: ContentSkeleton(layout: SkeletonLayout.document, count: 2),
            )
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                FrostedGlassCard(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'RINGKASAN LINTAS DOMAIN',
                        style: AppTypography.eyebrow,
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${recorded.length} dari ${earlyDetectionInstruments.length} instrumen memiliki catatan',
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
                  ...recorded.map(_buildInstrumentCard),
              ],
            ),
    );
  }

  Widget _buildInstrumentCard(
    MapEntry<String, List<HealthMeasurementEntity>> entry,
  ) {
    final latest = entry.value.first;
    final instrument = earlyDetectionInstruments[entry.key]!;
    final summary = plainSummaryFor(latest);
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 8, 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(Icons.fact_check_rounded, color: AppColors.navy800),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    instrument.title,
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                ScreeningEvidenceButton(
                  instrument.topic,
                  moduleTitle: instrument.title,
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(summary.headline, style: AppTypography.titleMedium),
            const SizedBox(height: 4),
            Text(summary.meaning, style: AppTypography.bodySmall),
            const SizedBox(height: 4),
            Text(
              'Langkah: ${summary.nextStep}',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 4),
            Text(
              'Diukur ${latest.measuredAt.toString().substring(0, 16)}',
              style: AppTypography.bodySmall,
            ),
            const SizedBox(height: 8),
            SaveToSoapButton(
              onSaved: widget.appState.linkSoapRecordToJourney,
              secondary: true,
              label: 'Simpan hasil ke SOAP',
              sources: SoapSources(measurementRecordIds: [latest.id]),
              onOpenRecord: (id) =>
                  openSavedSoapInApp(context, widget.appState, id),
            ),
          ],
        ),
      ),
    );
  }
}

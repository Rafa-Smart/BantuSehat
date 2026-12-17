import 'package:flutter/material.dart';

import '../../core/theme/app_typography.dart';
import '../state/healty_app_state.dart';
import '../widgets/catalog/catalog_group.dart';
import '../widgets/early_detection/early_detection_catalog.dart';
import '../widgets/early_detection/early_detection_module_card.dart';
import '../widgets/early_detection/screening_evidence_button.dart';
import 'early_detection_summary_screen.dart';
import '../widgets/healty_app_bar.dart';

export '../widgets/early_detection/early_detection_catalog.dart'
    show EarlyDetectionDomain;

class EarlyDetectionHubScreen extends StatefulWidget {
  const EarlyDetectionHubScreen({
    super.key,
    required this.appState,
    this.initialDomain,
  });

  final HealtyAppState appState;
  final EarlyDetectionDomain? initialDomain;

  @override
  State<EarlyDetectionHubScreen> createState() =>
      _EarlyDetectionHubScreenState();
}

class _EarlyDetectionHubScreenState extends State<EarlyDetectionHubScreen> {
  late EarlyDetectionDomain? _selectedDomain = widget.initialDomain;

  @override
  void initState() {
    super.initState();
    widget.appState.recordPatientVisit('/app/skrining');
  }

  void _push(Widget screen) =>
      Navigator.of(context)
          .push(MaterialPageRoute<void>(builder: (_) => screen));

  @override
  Widget build(BuildContext context) {
    final domains = _selectedDomain == null
        ? EarlyDetectionDomain.values
        : [_selectedDomain!];
    return Scaffold(
      appBar: HealtyAppBar(
        title: const Text('Deteksi Dini'),
        actions: const [ScreeningEvidenceButton.overview()],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 28),
              children: [
                Text('Pilih pemeriksaan', style: AppTypography.titleLarge),
                const SizedBox(height: 6),
                Text(
                  'Ikuti petunjuk sebelum tes. Hasil pemeriksaan mandiri tidak menggantikan diagnosis.',
                  style: AppTypography.bodySmall,
                ),
                const SizedBox(height: 12),
                Align(
                  alignment: Alignment.centerLeft,
                  child: OutlinedButton.icon(
                    onPressed: () => _push(
                      EarlyDetectionSummaryScreen(appState: widget.appState),
                    ),
                    icon: const Icon(Icons.summarize_outlined),
                    label: const Text('Ringkasan hasil'),
                  ),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 4,
                  children: [
                    _filter(label: 'Semua'),
                    for (final domain in EarlyDetectionDomain.values)
                      _filter(label: domain.label, domain: domain),
                  ],
                ),
                for (final domain in domains) ...[
                  const SizedBox(height: 20),
                  CatalogGroup(
                    title: domain.label,
                    itemLabel: 'pemeriksaan',
                    modules: [
                      for (final module in earlyDetectionModules(domain))
                        EarlyDetectionModuleCard(
                          module: module,
                          onTap: () => _push(module.build(widget.appState)),
                        ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _filter({required String label, EarlyDetectionDomain? domain}) =>
      ChoiceChip(
        label: Text(label),
        selected: _selectedDomain == domain,
        onSelected: (_) => setState(() => _selectedDomain = domain),
      );
}

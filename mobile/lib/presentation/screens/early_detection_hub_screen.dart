import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/scroll_tabs.dart';
import '../state/healty_app_state.dart';
import '../widgets/early_detection/early_detection_catalog.dart';
import '../widgets/early_detection/early_detection_module_card.dart';
import '../widgets/early_detection/early_detection_summary_entry.dart';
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

  int get _selectedIndex => _selectedDomain == null
      ? 0
      : EarlyDetectionDomain.values.indexOf(_selectedDomain!) + 1;

  @override
  Widget build(BuildContext context) {
    final domains = _selectedDomain == null
        ? EarlyDetectionDomain.values
        : [_selectedDomain!];
    final total = EarlyDetectionDomain.values.fold<int>(
      0,
      (sum, domain) => sum + earlyDetectionModules(domain).length,
    );
    return Scaffold(
      appBar: HealtyAppBar(
        title: 'Deteksi Dini',
        actions: const [ScreeningEvidenceButton.overview()],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
                  child: EarlyDetectionSummaryEntry(
                    onTap: () => _push(
                      EarlyDetectionSummaryScreen(appState: widget.appState),
                    ),
                  ),
                ),
                ScrollTabs(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  selected: _selectedIndex,
                  tabs: [
                    ScrollTab('Semua', count: total),
                    for (final domain in EarlyDetectionDomain.values)
                      ScrollTab(
                        domain.label,
                        count: earlyDetectionModules(domain).length,
                      ),
                  ],
                  onSelected: (index) => setState(
                    () => _selectedDomain = index == 0
                        ? null
                        : EarlyDetectionDomain.values[index - 1],
                  ),
                ),
                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 14, 16, 28),
                    children: [
                      for (final domain in domains) ...[
                        if (_selectedDomain == null) _DomainLabel(domain.label),
                        for (final module in earlyDetectionModules(domain)) ...[
                          EarlyDetectionModuleCard(
                            module: module,
                            onTap: () => _push(module.build(widget.appState)),
                          ),
                          const SizedBox(height: 10),
                        ],
                        const SizedBox(height: 6),
                      ],
                      Text(
                        'Hasil pemeriksaan mandiri tidak menggantikan diagnosis dokter.',
                        textAlign: TextAlign.center,
                        style: AppTypography.caption,
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DomainLabel extends StatelessWidget {
  const _DomainLabel(this.label);

  final String label;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(2, 4, 2, 8),
    child: Semantics(
      header: true,
      child: Text(
        label,
        style: AppTypography.titleMedium.copyWith(
          fontSize: 15,
          fontWeight: FontWeight.w800,
          color: AppColors.navy800,
        ),
      ),
    ),
  );
}

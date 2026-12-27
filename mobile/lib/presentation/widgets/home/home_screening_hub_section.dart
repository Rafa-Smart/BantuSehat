import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/entities/clinical_journey.dart';
import '../../../domain/entities/screening_entities.dart';
import '../../screens/early_detection_hub_screen.dart';
import '../../state/healty_app_state.dart';
import '../catalog/catalog_group.dart';
import '../catalog/catalog_module_card.dart';
import '../interview_catalog/interview_catalog_module.dart';
import '../interview_catalog/interview_evidence_button.dart';
import '../interview_catalog/open_catalog_interview.dart';

/// Shared catalog for the full screen and the shortcut opened from Beranda.
class HomeScreeningHubSection extends StatefulWidget {
  const HomeScreeningHubSection({
    super.key,
    required this.appState,
    required this.onOpenScreening,
    required this.onOpenHistory,
    this.loadModules,
    this.activeScreening,
    this.showEvidenceOverview = true,
  });

  final HealtyAppState appState;
  final OpenInterview onOpenScreening;
  final VoidCallback onOpenHistory;
  final Future<List<ScreeningModuleEntity>> Function()? loadModules;
  final JourneyScreeningContext? activeScreening;
  final bool showEvidenceOverview;

  @override
  State<HomeScreeningHubSection> createState() =>
      _HomeScreeningHubSectionState();
}

class _HomeScreeningHubSectionState extends State<HomeScreeningHubSection> {
  InterviewCategory? _selected;
  List<InterviewCatalogModule> _modules = fallbackInterviewModules;

  @override
  void initState() {
    super.initState();
    _loadCatalog();
  }

  Future<void> _loadCatalog() async {
    final loadModules = widget.loadModules;
    if (loadModules == null) return;
    try {
      final modules = await loadModules();
      if (mounted && modules.isNotEmpty) {
        setState(() {
          _modules = modules.map(InterviewCatalogModule.fromRemote).toList();
        });
      }
    } catch (_) {
      // Keep the local catalog available offline.
    }
  }

  @override
  Widget build(BuildContext context) {
    final groups = {
      for (final category in InterviewCategory.values)
        category: _modules
            .where((module) => module.category == category)
            .toList(),
    };

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                'Pilih topik wawancara',
                style: AppTypography.titleLarge,
              ),
            ),
            if (widget.showEvidenceOverview)
              const InterviewEvidenceButton.overview(),
          ],
        ),
        const SizedBox(height: 4),
        Text(
          'Jawab pertanyaan untuk melihat saran tindak lanjut.',
          style: AppTypography.bodyMedium,
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 6,
          children: [
            TextButton.icon(
              onPressed: widget.onOpenHistory,
              icon: const Icon(Icons.history_rounded, size: 18),
              label: const Text(
                'Riwayat Skrining',
                style: TextStyle(fontSize: 15),
              ),
            ),
            TextButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute<void>(
                  builder: (_) =>
                      EarlyDetectionHubScreen(appState: widget.appState),
                ),
              ),
              icon: const Icon(Icons.monitor_heart_outlined, size: 18),
              label: const Text('Deteksi Dini', style: TextStyle(fontSize: 15)),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Wrap(
          spacing: 8,
          runSpacing: 4,
          children: [
            _filter('Semua (${_modules.length})', null),
            for (final category in InterviewCategory.values)
              _filter(
                '${category.label} (${groups[category]!.length})',
                category,
              ),
          ],
        ),
        for (final category in InterviewCategory.values)
          if ((_selected == null || _selected == category) &&
              groups[category]!.isNotEmpty) ...[
            const SizedBox(height: 20),
            CatalogGroup(
              title: category.label,
              modules: [
                for (final module in groups[category]!)
                  CatalogModuleCard(
                    icon: module.icon,
                    accent: category == InterviewCategory.common
                        ? AppColors.navy700
                        : AppColors.triageYellow,
                    title: module.title,
                    description: module.description,
                    details: [?module.detail],
                    action: InterviewEvidenceButton(
                      moduleId: module.id,
                      moduleTitle: module.title,
                      moduleVersion: module.version,
                    ),
                    onTap: module.available ? () => _open(module) : null,
                  ),
              ],
            ),
          ],
        if (_selected case final category? when groups[category]!.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: Text('Belum ada topik di kategori ini.'),
          ),
      ],
    );
  }

  Widget _filter(String label, InterviewCategory? category) => ChoiceChip(
    labelStyle: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
    label: Text(label),
    selected: _selected == category,
    showCheckmark: false,
    onSelected: (_) => setState(() => _selected = category),
  );

  void _open(InterviewCatalogModule module) {
    openCatalogInterview(
      context: context,
      appState: widget.appState,
      existing: widget.activeScreening,
      modId: module.id,
      fullTitle: module.interviewTitle,
      moduleVersion: module.version,
      onOpenScreening: widget.onOpenScreening,
    );
  }
}

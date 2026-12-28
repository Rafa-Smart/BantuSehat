import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/scroll_tabs.dart';
import '../../../domain/entities/clinical_journey.dart';
import '../../../domain/entities/screening_entities.dart';
import '../../state/healty_app_state.dart';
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
    this.loadModules,
    this.activeScreening,
    this.showEvidenceOverview = true,
  });

  final HealtyAppState appState;
  final OpenInterview onOpenScreening;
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

    final visible = [
      for (final category in InterviewCategory.values)
        if (_selected == null || _selected == category) ...groups[category]!,
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          children: [
            Expanded(
              child: ScrollTabs(
                selected: _selected == null
                    ? 0
                    : InterviewCategory.values.indexOf(_selected!) + 1,
                tabs: [
                  ScrollTab('Semua', count: _modules.length),
                  for (final category in InterviewCategory.values)
                    ScrollTab(category.label, count: groups[category]!.length),
                ],
                onSelected: (index) => setState(
                  () => _selected = index == 0
                      ? null
                      : InterviewCategory.values[index - 1],
                ),
              ),
            ),
            if (widget.showEvidenceOverview) ...[
              const SizedBox(width: 4),
              const InterviewEvidenceButton.overview(),
            ],
          ],
        ),
        const SizedBox(height: 14),
        for (final module in visible) ...[
          CatalogModuleCard(
            icon: module.icon,
            accent: module.category == InterviewCategory.common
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
          const SizedBox(height: 10),
        ],
        if (visible.isEmpty)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 20),
            child: Text('Belum ada topik di kategori ini.'),
          ),
      ],
    );
  }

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

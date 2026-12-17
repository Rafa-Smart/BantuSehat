import 'package:flutter/material.dart';

import '../state/healty_app_state.dart';
import '../widgets/home/home_screening_hub_section.dart';
import '../widgets/interview_catalog/interview_evidence_button.dart';
import 'screening_history_screen.dart';
import 'screening_interview_screen.dart';
import '../widgets/healty_app_bar.dart';

class ScreeningCatalogScreen extends StatelessWidget {
  final HealtyAppState appState;

  const ScreeningCatalogScreen({super.key, required this.appState});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: const Text('Wawancara AI'),
        actions: const [InterviewEvidenceButton.overview()],
      ),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 680),
            child: ListView(
              padding: const EdgeInsets.fromLTRB(18, 12, 18, 30),
              children: [
                HomeScreeningHubSection(
                  appState: appState,
                  loadModules: appState.canLoadScreeningCatalog
                      ? appState.getScreeningModules
                      : null,
                  activeScreening: appState.activeJourney?.screening,
                  showEvidenceOverview: false,
                  onOpenScreening:
                      (context, moduleId, title, {moduleVersion}) =>
                          Navigator.of(context).push(
                            MaterialPageRoute<void>(
                              builder: (_) => ScreeningInterviewScreen(
                                appState: appState,
                                moduleId: moduleId,
                                moduleTitle: title,
                                moduleVersion: moduleVersion,
                              ),
                            ),
                          ),
                  onOpenHistory: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) =>
                          ScreeningHistoryScreen(appState: appState),
                    ),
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

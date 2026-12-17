import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../state/healty_app_state.dart';
import '../widgets/sos_countdown_sheet.dart';
import '../widgets/home/home_screening_hub_section.dart';
import 'heart_rate_screen.dart';
import 'screening_interview_screen.dart';
import 'screening_history_screen.dart';
import 'profile_settings_screen.dart';
import 'patient_dashboard_clone_mobile.dart';
import 'patient_consultations_screen.dart';
import 'reminder_screen.dart';
import 'vision_suite_screen.dart';
import 'hearing_screening_screen.dart';
import 'early_detection_hub_screen.dart';

class HomeScreen extends StatelessWidget {
  final HealtyAppState appState;
  final VoidCallback? onSignOut;
  final Future<void> Function()? onDeleteAccount;
  final Future<void> Function()? onSignOutAll;
  const HomeScreen({
    super.key,
    required this.appState,
    this.onSignOut,
    this.onDeleteAccount,
    this.onSignOutAll,
  });

  void _openProfileSettings(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ProfileSettingsScreen(
          appState: appState,
          onSignOut: onSignOut,
          onDeleteAccount: onDeleteAccount,
          onSignOutAll: onSignOutAll,
        ),
      ),
    );
  }

  void _openScreening(
    BuildContext context,
    String moduleId,
    String title, {
    String? moduleVersion,
  }) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScreeningInterviewScreen(
          appState: appState,
          moduleId: moduleId,
          moduleTitle: title,
          moduleVersion: moduleVersion,
        ),
      ),
    );
  }

  void _openScreeningHistory(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => ScreeningHistoryScreen(appState: appState),
      ),
    );
  }

  void _openHeartRate(BuildContext context) {
    HapticFeedback.selectionClick();
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (context) => HeartRateScreen(appState: appState),
      ),
    );
  }

  void _openChat() {
    HapticFeedback.selectionClick();
    appState.setTabIndex(1);
  }

  void _openRecords() {
    HapticFeedback.selectionClick();
    appState.setTabIndex(4);
  }

  @override
  Widget build(BuildContext context) => PatientDashboardCloneMobile(
    appState: appState,
    onScreening: (module, title) => _openScreening(context, module, title),
    onScreeningHome: () => showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (sheetContext) => FractionallySizedBox(
        heightFactor: 0.85,
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: _screeningHubSection(sheetContext),
        ),
      ),
    ),
    onConsultation: () => Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => PatientConsultationsScreen(appState: appState),
      ),
    ),
    onReminders: () => Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => ReminderScreen(appState: appState)),
    ),
    onEarlyDetection: () => Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => EarlyDetectionHubScreen(appState: appState),
      ),
    ),
    onVision: () => Navigator.push(
      context,
      MaterialPageRoute(builder: (_) => VisionSuiteScreen(appState: appState)),
    ),
    onHearing: () => Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => HearingScreeningScreen(appState: appState),
      ),
    ),
    onHeartRate: () => _openHeartRate(context),
    // "!" langsung membuka hitung mundur SOS, seperti tombol web.
    onSos: () =>
        unawaited(showSosCountdownSheet(context, triggerSource: 'manual_sos')),
    onChat: _openChat,
    onProfile: () => _openProfileSettings(context),
    onRecords: _openRecords,
  );

  Widget _screeningHubSection(BuildContext context) {
    return HomeScreeningHubSection(
      appState: appState,
      onOpenScreening: _openScreening,
      onOpenHistory: () => _openScreeningHistory(context),
      loadModules: appState.canLoadScreeningCatalog
          ? appState.getScreeningModules
          : null,
      activeScreening: appState.activeJourney?.screening,
    );
  }
}

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../state/healty_app_state.dart';
import '../widgets/healty_app_bar.dart';
import '../widgets/settings/settings_account_tab.dart';
import '../widgets/settings/settings_medical_tab.dart';
import '../widgets/settings/settings_notifications_tab.dart';
import '../widgets/settings/settings_privacy_tab.dart';
import '../widgets/settings/settings_security_tab.dart';
import '../widgets/settings/settings_tab_bar.dart';

/// Pengaturan pasien: lima tab (Akun, Profil Medis, Notifikasi, Privasi, Keamanan); Keamanan khusus aplikasi.
class ProfileSettingsScreen extends StatefulWidget {
  final HealtyAppState appState;
  final VoidCallback? onSignOut;
  final Future<void> Function()? onDeleteAccount;
  final Future<void> Function()? onSignOutAll;

  const ProfileSettingsScreen({
    super.key,
    required this.appState,
    this.onSignOut,
    this.onDeleteAccount,
    this.onSignOutAll,
  });

  @override
  State<ProfileSettingsScreen> createState() => _ProfileSettingsScreenState();
}

class _ProfileSettingsScreenState extends State<ProfileSettingsScreen> {
  SettingsTab _tab = SettingsTab.account;

  Widget _tabBody(SettingsTab tab) {
    switch (tab) {
      case SettingsTab.account:
        return SettingsAccountTab(
          appState: widget.appState,
          onSignOut: widget.onSignOut,
          onSignOutAll: widget.onSignOutAll,
          showFamilyAccounts: widget.appState.isPatientRole,
        );
      case SettingsTab.medical:
        return SettingsMedicalTab(appState: widget.appState);
      case SettingsTab.notifications:
        return SettingsNotificationsTab(appState: widget.appState);
      case SettingsTab.privacy:
        return SettingsPrivacyTab(
          appState: widget.appState,
          onDeleteAccount: widget.onDeleteAccount,
        );
      case SettingsTab.security:
        return const SettingsSecurityTab();
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: widget.appState,
    builder: (context, _) => _buildScaffold(context),
  );

  Widget _buildScaffold(BuildContext context) {
    final tabs = settingsTabsForRole(isPatient: widget.appState.isPatientRole);
    final current = tabs.contains(_tab) ? _tab : tabs.first;
    final highContrast = MediaQuery.highContrastOf(context);
    return Scaffold(
      backgroundColor: highContrast ? Colors.white : AppColors.surfaceSoft,
      appBar: HealtyAppBar(title: 'Profil & Pengaturan'),
      body: SafeArea(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 720),
            child: Column(
              children: [
                const SizedBox(height: 8),
                SettingsTabBar(
                  tabs: tabs,
                  selected: current,
                  onSelect: (tab) => setState(() => _tab = tab),
                ),
                Expanded(
                  child: ListView(
                    key: ValueKey(current),
                    padding: const EdgeInsets.fromLTRB(20, 18, 20, 40),
                    physics: const BouncingScrollPhysics(),
                    children: [_tabBody(current)],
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

import 'package:flutter/material.dart';

import '../core/theme/app_colors.dart';
import '../core/widgets/nav_dock_item.dart';
import '../presentation/screens/early_detection_hub_screen.dart';
import '../presentation/screens/profile_settings_screen.dart';
import '../presentation/screens/screening_catalog_screen.dart';
import '../presentation/state/healty_app_state.dart';

/// Isi menu aksi di sisi kanan dock pasien. Urutan item sama dengan
/// [openPatientDockDestination].
const List<NavDockItem> patientDockMenuItems = [
  NavDockItem(
    Icons.fact_check_outlined,
    'Wawancara',
    accent: AppColors.triageGreen,
  ),
  NavDockItem(
    Icons.monitor_heart_outlined,
    'Deteksi Dini',
    accent: AppColors.rose500,
  ),
  NavDockItem(
    Icons.document_scanner_outlined,
    'Pindai',
    accent: AppColors.sky600,
  ),
  NavDockItem(
    Icons.mark_chat_unread_outlined,
    'Chats',
    accent: AppColors.navy700,
  ),
  NavDockItem(Icons.alarm_rounded, 'Pengingat', accent: AppColors.amber500),
  NavDockItem(Icons.location_on_outlined, 'Radar', accent: AppColors.sky500),
  NavDockItem(
    Icons.medical_services_outlined,
    'Konsultasi',
    accent: AppColors.teal700,
  ),
  NavDockItem(Icons.settings_outlined, 'Pengaturan', accent: AppColors.navy800),
];

/// Tab pasien di dock bawah: Beranda, Chat AI, Komunitas, Catatan.
const List<int> patientDockTabs = [0, 1, 5, 4];

/// Membuka tujuan [index] dari [patientDockMenuItems].
void openPatientDockDestination(
  BuildContext context,
  HealtyAppState appState,
  int index, {
  required VoidCallback onSignOut,
  required Future<void> Function() onDeleteAccount,
  required Future<void> Function() onSignOutAll,
}) {
  void push(Widget screen) =>
      Navigator.of(context)
          .push(MaterialPageRoute<void>(builder: (_) => screen));
  switch (index) {
    case 0:
      push(ScreeningCatalogScreen(appState: appState));
    case 1:
      push(EarlyDetectionHubScreen(appState: appState));
    case 2:
      appState.setTabIndex(2);
    case 3:
      appState.setTabIndex(7);
    case 4:
      appState.setTabIndex(8);
    case 5:
      appState.setTabIndex(3);
    case 6:
      appState.setTabIndex(6);
    case 7:
      push(
        ProfileSettingsScreen(
          appState: appState,
          onSignOut: onSignOut,
          onDeleteAccount: onDeleteAccount,
          onSignOutAll: onSignOutAll,
        ),
      );
  }
}

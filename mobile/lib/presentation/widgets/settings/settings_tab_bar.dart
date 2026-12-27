import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Tab layar Pengaturan, urutannya sama dengan versi web.
/// Tab yang boleh dilihat: pasien semuanya; dokter dan admin hanya Akun dan Keamanan
/// (profil medis, notifikasi, serta privasi/aksesibilitas khusus pasien).
List<SettingsTab> settingsTabsForRole({required bool isPatient}) => isPatient
    ? SettingsTab.values
    : const [SettingsTab.account, SettingsTab.security];

enum SettingsTab {
  account('Akun', Icons.person_outline_rounded),
  medical('Profil Medis', Icons.medical_information_outlined),
  notifications('Notifikasi', Icons.notifications_none_rounded),
  privacy('Privasi', Icons.shield_outlined),
  security('Keamanan', Icons.fingerprint_rounded);

  const SettingsTab(this.label, this.icon);
  final String label;
  final IconData icon;
}

/// Baris tab yang bisa digeser; tab aktif berwarna navy.
class SettingsTabBar extends StatelessWidget {
  const SettingsTabBar({
    super.key,
    required this.selected,
    required this.onSelect,
    this.tabs = SettingsTab.values,
  });

  /// Tab yang ditampilkan; dokter dan admin hanya melihat sebagian.
  final List<SettingsTab> tabs;
  final SettingsTab selected;
  final ValueChanged<SettingsTab> onSelect;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 44,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        itemCount: tabs.length,
        separatorBuilder: (_, _) => const SizedBox(width: 8),
        itemBuilder: (context, index) {
          final tab = tabs[index];
          final active = tab == selected;
          return Semantics(
            button: true,
            selected: active,
            label: tab.label,
            child: InkWell(
              key: Key('settings-tab-${tab.name}'),
              borderRadius: BorderRadius.circular(22),
              onTap: () => onSelect(tab),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 160),
                padding: const EdgeInsets.symmetric(horizontal: 14),
                decoration: BoxDecoration(
                  color: active ? AppColors.navy800 : Colors.white,
                  borderRadius: BorderRadius.circular(22),
                  border: Border.all(
                    color: active ? AppColors.navy800 : AppColors.sky200,
                  ),
                ),
                child: Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Icon(
                      tab.icon,
                      size: 18,
                      color: active ? Colors.white : AppColors.navy700,
                    ),
                    const SizedBox(width: 6),
                    Text(
                      tab.label,
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: active ? Colors.white : AppColors.navy800,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}

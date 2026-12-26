import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../security/app_lock_controller.dart';
import '../../security/app_lock_dialogs.dart';
import '../../security/app_lock_gate.dart';
import 'settings_common.dart';

/// Tab "Keamanan" (khusus aplikasi): kunci aplikasi dengan kata sandi + sidik jari.
class SettingsSecurityTab extends StatelessWidget {
  const SettingsSecurityTab({super.key});

  void _toast(BuildContext context, String message) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final controller = AppLockScope.maybeOf(context);
    if (controller == null) {
      return const SettingsCard(
        child: Text('Kunci aplikasi tidak tersedia di perangkat ini.'),
      );
    }
    return _Body(controller: controller, toast: (m) => _toast(context, m));
  }
}

class _Body extends StatelessWidget {
  const _Body({required this.controller, required this.toast});

  final AppLockController controller;
  final void Function(String) toast;

  Future<void> _toggleLock(BuildContext context, bool on) async {
    if (on) {
      final done = await showCreatePasscodeDialog(context, controller);
      if (done) {
        toast('Kunci aplikasi aktif.');
      }
    } else {
      final done = await showDisablePasscodeDialog(context, controller);
      if (done) {
        toast('Kunci aplikasi dimatikan.');
      }
    }
  }

  Future<void> _toggleBiometric(bool on) async {
    final ok = await controller.setBiometric(on);
    if (!ok && on) {
      toast(
        controller.biometricAvailable ? 'Pemindaian sidik jari dibatalkan.' : 'Belum ada sidik jari terdaftar di perangkat ini. Daftarkan di Pengaturan ponsel.',
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final enabled = controller.enabled;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SettingsSectionHeader(
          'Kunci aplikasi',
          subtitle: 'Setiap membuka BantuSehat, minta kata sandi aplikasi atau sidik jari.',
        ),
        SettingsCard(
          padding: const EdgeInsets.symmetric(vertical: 4),
          child: Material(
            type: MaterialType.transparency,
            child: Column(
              children: [
                SwitchListTile(
                  key: const Key('security-lock-switch'),
                  secondary: const Icon(
                    Icons.lock_outline_rounded,
                    color: AppColors.navy800,
                  ),
                  title: const Text('Kunci dengan kata sandi'),
                  subtitle: const Text(
                    'Terpisah dari kata sandi akun. Tidak dikirim ke server.',
                  ),
                  value: enabled,
                  onChanged: (v) => _toggleLock(context, v),
                ),
                if (enabled) ...[
                  const Divider(height: 1),
                  SwitchListTile(
                    key: const Key('security-biometric-switch'),
                    secondary: const Icon(
                      Icons.fingerprint_rounded,
                      color: AppColors.navy800,
                    ),
                    title: const Text('Buka dengan sidik jari'),
                    subtitle: Text(
                      controller.biometricAvailable
                          ? 'Kata sandi aplikasi tetap bisa dipakai kapan saja.'
                          : 'Belum ada sidik jari terdaftar di perangkat ini.',
                    ),
                    value: controller.biometricEnabled,
                    onChanged:
                        controller.biometricAvailable ||
                            controller.biometricEnabled
                        ? _toggleBiometric
                        : null,
                  ),
                  const Divider(height: 1),
                  ListTile(
                    key: const Key('security-change-passcode'),
                    leading: const Icon(
                      Icons.password_rounded,
                      color: AppColors.navy800,
                    ),
                    title: const Text('Ubah kata sandi aplikasi'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () async {
                      if (await showChangePasscodeDialog(context, controller)) {
                        toast('Kata sandi aplikasi diperbarui.');
                      }
                    },
                  ),
                ],
              ],
            ),
          ),
        ),
        const SizedBox(height: 12),
        Text(
          'Aplikasi terkunci otomatis bila ditinggalkan lebih dari 30 detik. '
          'Lupa kata sandi aplikasi? Anda dapat keluar dari akun lalu masuk lagi.',
          style: AppTypography.caption.copyWith(color: AppColors.textMuted),
        ),
      ],
    );
  }
}

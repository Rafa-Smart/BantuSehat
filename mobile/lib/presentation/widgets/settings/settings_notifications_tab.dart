import 'package:flutter/material.dart';

import '../../../core/services/native_notification_preference_service.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../state/healty_app_state.dart';
import 'settings_common.dart';
import 'settings_telegram_card.dart';

/// Tab "Notifikasi": notifikasi di perangkat/dalam aplikasi dan pengingat Telegram.
class SettingsNotificationsTab extends StatefulWidget {
  const SettingsNotificationsTab({super.key, required this.appState});

  final HealtyAppState appState;

  @override
  State<SettingsNotificationsTab> createState() =>
      _SettingsNotificationsTabState();
}

class _SettingsNotificationsTabState extends State<SettingsNotificationsTab> {
  late final NativeNotificationPreferenceService _native;
  bool _nativeEnabled = true;

  @override
  void initState() {
    super.initState();
    _native = NativeNotificationPreferenceService(
      auth: widget.appState.authRepository,
    );
    _loadNative();
  }

  Future<void> _loadNative() async {
    try {
      final enabled = await _native.loadEnabled();
      if (mounted) setState(() => _nativeEnabled = enabled);
    } catch (_) {
      // Pakai nilai lokal bila sedang offline.
    }
  }

  Future<void> _toggleNative(bool enabled) async {
    try {
      final saved = await _native.setEnabled(enabled);
      if (!mounted) return;
      setState(() => _nativeEnabled = saved);
      await widget.appState.syncReminders();
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Preferensi notifikasi native gagal disimpan.'),
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SettingsSectionHeader(
          'Notifikasi Sistem',
          subtitle: 'Terpisah dari Telegram. Berlaku di perangkat dan dalam aplikasi.',
        ),
        AnimatedBuilder(
          animation: widget.appState,
          builder: (context, _) {
            final prefs = widget.appState.notificationPreferences;
            return SettingsCard(
              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
              child: Material(
                type: MaterialType.transparency,
                child: Column(
                  children: [
                    _SwitchRow(
                      title: 'Notifikasi Flutter native',
                      subtitle: 'Alarm jadwal di perangkat ini. Isi layar terkunci tetap umum.',
                      value: _nativeEnabled,
                      onChanged: _toggleNative,
                    ),
                    const Divider(height: 1),
                    _SwitchRow(
                      title: 'Notifikasi In-App Sistem',
                      subtitle: 'Saran fitur yang belum dibuka dan ajakan kembali jika lama tidak membuka aplikasi, sama seperti web.',
                      value: prefs.app.engagement,
                      onChanged: (v) =>
                          widget.appState.updateNotificationPreferences(
                            prefs.copyWith(
                              app: prefs.app.copyWith(engagement: v),
                            ),
                          ),
                    ),
                  ],
                ),
              ),
            );
          },
        ),
        const SizedBox(height: 22),
        const SettingsSectionHeader('Integrasi Telegram'),
        SettingsTelegramCard(appState: widget.appState),
      ],
    );
  }
}

class _SwitchRow extends StatelessWidget {
  const _SwitchRow({
    required this.title,
    required this.subtitle,
    required this.value,
    required this.onChanged,
  });

  final String title;
  final String subtitle;
  final bool value;
  final ValueChanged<bool> onChanged;

  @override
  Widget build(BuildContext context) {
    return SwitchListTile.adaptive(
      contentPadding: EdgeInsets.zero,
      secondary: Container(
        width: 40,
        height: 40,
        decoration: BoxDecoration(
          color: value ? const Color(0xFFD1FAE5) : const Color(0xFFF1F5F9),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Icon(
          Icons.notifications_active_rounded,
          size: 20,
          color: value ? const Color(0xFF047857) : AppColors.textMuted,
        ),
      ),
      title: Text(
        title,
        style: AppTypography.bodySmall.copyWith(
          fontWeight: FontWeight.w700,
          color: AppColors.navy800,
        ),
      ),
      subtitle: Text(subtitle, style: AppTypography.caption),
      value: value,
      onChanged: onChanged,
    );
  }
}

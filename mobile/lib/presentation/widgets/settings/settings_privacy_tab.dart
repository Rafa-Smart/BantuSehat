import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../screens/clinical_info_screen.dart';
import '../../state/healty_app_state.dart';
import 'settings_common.dart';

/// Tab "Privasi": aksesibilitas, hak data pasien (UU PDP), informasi klinis, hapus akun.
class SettingsPrivacyTab extends StatefulWidget {
  const SettingsPrivacyTab({
    super.key,
    required this.appState,
    this.onDeleteAccount,
  });

  final HealtyAppState appState;
  final Future<void> Function()? onDeleteAccount;

  @override
  State<SettingsPrivacyTab> createState() => _SettingsPrivacyTabState();
}

class _SettingsPrivacyTabState extends State<SettingsPrivacyTab> {
  bool _showCopySuccess = false;

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _downloadCopy() async {
    HapticFeedback.mediumImpact();
    try {
      final directory = await getApplicationDocumentsDirectory();
      final date = DateTime.now().toIso8601String().substring(0, 10);
      final file = File('${directory.path}/healty-rekam-medis-$date.json');
      await file.writeAsString(await widget.appState.buildMedicalCopyJson());
      if (mounted) setState(() => _showCopySuccess = true);
      _toast('Salinan rekam medis tersimpan: ${file.path}');
    } catch (error) {
      _toast('Gagal menyimpan salinan rekam medis: $error');
    }
  }

  Future<void> _confirmDeleteAccount() async {
    final controller = TextEditingController();
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Hapus akun dan data?'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Tindakan ini menghapus akun, rekam medis, seluruh tautan QR SOAP aktif, dan salinan SOAP pasien ini yang tersimpan di riwayat dokter dalam BantuSehat secara permanen. Ketik HAPUS AKUN untuk melanjutkan.',
            ),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              decoration: const InputDecoration(labelText: 'Konfirmasi'),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext, false),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(
              dialogContext,
              controller.text.trim() == 'HAPUS AKUN',
            ),
            child: const Text('Hapus permanen'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (confirmed != true) return;
    try {
      await widget.onDeleteAccount?.call();
    } catch (error) {
      _toast('Penghapusan akun belum berhasil: $error');
    }
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SettingsSectionHeader('Aksesibilitas & Tampilan'),
        SettingsCard(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 4),
          child: Material(
            color: Colors.transparent,
            child: SwitchListTile(
              contentPadding: EdgeInsets.zero,
              value: widget.appState.highContrastMode,
              onChanged: (_) =>
                  setState(widget.appState.toggleHighContrastMode),
              title: Text(
                'Mode Kontras Tinggi',
                style: AppTypography.bodySmall.copyWith(
                  fontWeight: FontWeight.bold,
                  color: AppColors.navy800,
                ),
              ),
              subtitle: Text(
                'Meningkatkan ketebalan font dan garis batas untuk lansia.',
                style: AppTypography.caption.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 22),
        const SettingsSectionHeader('Hak Data Pasien & UU PDP'),
        SettingsCard(
          tint: const Color(0xFFF0FDF4),
          borderColor: const Color(0xFF86EFAC),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.shield_outlined,
                    color: Color(0xFF15803D),
                    size: 20,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Kepatuhan Permenkes No. 24/2022',
                      style: AppTypography.bodySmall.copyWith(
                        fontWeight: FontWeight.bold,
                        color: const Color(0xFF14532D),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              Text(
                'Seluruh rekaman medis dan konsultasi dienkripsi dengan standar kesehatan nasional.',
                style: AppTypography.caption.copyWith(
                  color: const Color(0xFF166534),
                ),
              ),
              const SizedBox(height: 12),
              ElevatedButton.icon(
                onPressed: _downloadCopy,
                style: ElevatedButton.styleFrom(
                  backgroundColor: Colors.white,
                  foregroundColor: const Color(0xFF15803D),
                  elevation: 0,
                  side: const BorderSide(color: Color(0xFF86EFAC)),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.file_download_outlined, size: 18),
                label: Text(
                  _showCopySuccess
                      ? '✓ Salinan Siap Diunduh'
                      : 'Unduh Salinan Rekam Medis (JSON)',
                  style: const TextStyle(
                    fontWeight: FontWeight.bold,
                    fontSize: 12.5,
                  ),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        OutlinedButton.icon(
          onPressed: () => Navigator.of(
            context,
          ).push(MaterialPageRoute(builder: (_) => const ClinicalInfoScreen())),
          icon: const Icon(Icons.menu_book_outlined),
          label: const Text('Panduan, Privasi, & Disclaimer Medis'),
        ),
        const SizedBox(height: 22),
        const SettingsSectionHeader('Zona Berbahaya'),
        SettingsCard(
          tint: const Color(0xFFFFF1F2),
          borderColor: const Color(0xFFFDA4AF),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Menghapus akun menghapus seluruh data Anda secara permanen dan tidak dapat dibatalkan.',
                style: AppTypography.caption.copyWith(
                  color: const Color(0xFF9F1239),
                ),
              ),
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: widget.onDeleteAccount == null
                    ? null
                    : _confirmDeleteAccount,
                style: OutlinedButton.styleFrom(
                  foregroundColor: Colors.red,
                  side: const BorderSide(color: Colors.red),
                ),
                child: const Text('Hapus Akun & Data (HAPUS AKUN)'),
              ),
            ],
          ),
        ),
      ],
    );
  }
}

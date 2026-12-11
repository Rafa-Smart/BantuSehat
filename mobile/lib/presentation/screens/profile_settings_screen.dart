import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import 'dart:io';

import 'package:path_provider/path_provider.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/network/api_endpoints.dart';
import '../../core/services/telegram_notification_service.dart';
import '../../core/services/native_notification_preference_service.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../state/healty_app_state.dart';
import '../widgets/medical_profile_sheet.dart';
import 'clinical_info_screen.dart';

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
  bool _isSwitching = false;
  bool _showCopySuccess = false;
  bool _isAddingGoogle = false;

  late final TelegramNotificationService _telegramService;
  late final NativeNotificationPreferenceService _nativeNotifications;
  bool _nativeNotificationsEnabled = true;
  final TextEditingController _phoneController = TextEditingController();
  TelegramNotificationStatus _telegramStatus =
      const TelegramNotificationStatus();
  String _selectedTimezone = 'Asia/Jakarta';
  bool _isLoadingTelegram = false;
  bool _isSavingPhone = false;
  bool _isSendingTelegramTest = false;

  @override
  void initState() {
    super.initState();
    _telegramService = TelegramNotificationService(
      auth: widget.appState.authRepository,
    );
    _nativeNotifications = NativeNotificationPreferenceService(
      auth: widget.appState.authRepository,
    );
    _loadTelegramStatus();
    _loadNativeNotifications();
  }

  Future<void> _loadNativeNotifications() async {
    try {
      final enabled = await _nativeNotifications.loadEnabled();
      if (mounted) setState(() => _nativeNotificationsEnabled = enabled);
    } catch (_) {
      // Keep local default if offline.
    }
  }

  Future<void> _toggleNativeNotifications(bool enabled) async {
    try {
      final saved = await _nativeNotifications.setEnabled(enabled);
      if (!mounted) return;
      setState(() => _nativeNotificationsEnabled = saved);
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
  void dispose() {
    _phoneController.dispose();
    super.dispose();
  }

  Future<void> _loadTelegramStatus() async {
    if (!mounted) return;
    setState(() => _isLoadingTelegram = true);
    try {
      final status = await _telegramService.fetchStatus();
      if (!mounted) return;
      setState(() {
        _telegramStatus = status;
        if (status.phoneNumber != null && status.phoneNumber!.isNotEmpty) {
          _phoneController.text = status.phoneNumber!;
        }
        _selectedTimezone = status.timezone;
      });
    } catch (_) {
      // Tetap tampilkan form offline secara aman tanpa mengganggu layar pengaturan.
    } finally {
      if (mounted) setState(() => _isLoadingTelegram = false);
    }
  }

  Future<void> _handleSavePhone() async {
    final raw = _phoneController.text.trim();
    if (raw.length < 8) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Masukkan nomor HP yang valid terlebih dahulu.'),
        ),
      );
      return;
    }
    setState(() => _isSavingPhone = true);
    try {
      final updated = await _telegramService.savePhone(
        raw,
        timezone: _selectedTimezone,
      );
      if (!mounted) return;
      setState(() {
        _telegramStatus = updated;
        if (updated.phoneNumber != null) {
          _phoneController.text = updated.phoneNumber!;
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Nomor HP tersimpan. Sekarang Anda dapat menghubungkan Telegram.',
          ),
        ),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Gagal menyimpan nomor HP: $e')));
      }
    } finally {
      if (mounted) setState(() => _isSavingPhone = false);
    }
  }

  Future<void> _openTelegramWebConnect() async {
    final uri = Uri.parse(ApiEndpoints.webSettingsTelegramUrl);
    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!launched && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Buka browser ke ${ApiEndpoints.webSettingsTelegramUrl}',
          ),
        ),
      );
    }
  }

  Future<void> _handleToggleTelegram(bool nextValue) async {
    try {
      final updated = await _telegramService.setEnabled(nextValue);
      if (mounted) setState(() => _telegramStatus = updated);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal mengubah notifikasi Telegram: $e')),
        );
      }
    }
  }

  Future<void> _handleSendTelegramTest() async {
    setState(() => _isSendingTelegramTest = true);
    try {
      await _telegramService.sendTestNotification();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Pesan tes berhasil dikirim ke Telegram Anda.'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Gagal mengirim pesan tes: $e')));
      }
    } finally {
      if (mounted) setState(() => _isSendingTelegramTest = false);
    }
  }

  Future<void> _handleUnlinkTelegram() async {
    try {
      final updated = await _telegramService.unlink();
      if (mounted) {
        setState(() => _telegramStatus = updated);
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Tautan Telegram diputuskan.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('Gagal memutuskan tautan: $e')));
      }
    }
  }

  Future<void> _handleSwitch(String userId) async {
    setState(() => _isSwitching = true);
    HapticFeedback.selectionClick();
    try {
      await widget.appState.switchAccount(userId);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Berhasil beralih akun keluarga.'),
            duration: Duration(seconds: 2),
            backgroundColor: Color(0xFF0F172A),
          ),
        );
      }
    } finally {
      if (mounted) {
        setState(() => _isSwitching = false);
      }
    }
  }

  Future<void> _handleAddGoogle() async {
    if (_isAddingGoogle) return;
    HapticFeedback.selectionClick();
    setState(() => _isAddingGoogle = true);
    try {
      await widget.appState.addGoogleAccount();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Akun Google berhasil ditambahkan.')),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Tidak dapat menambahkan akun Google: $error'),
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _isAddingGoogle = false);
    }
  }

  Future<void> _handleDownloadCopy() async {
    HapticFeedback.mediumImpact();
    try {
      final directory = await getApplicationDocumentsDirectory();
      final file = File(
        '${directory.path}/healty-rekam-medis-${DateTime.now().toIso8601String().substring(0, 10)}.json',
      );
      await file.writeAsString(widget.appState.buildMedicalCopyJson());
      if (mounted) {
        setState(() => _showCopySuccess = true);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Salinan rekam medis tersimpan: ${file.path}'),
          ),
        );
      }
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Gagal menyimpan salinan rekam medis: $error'),
          ),
        );
      }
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
              'Tindakan ini menghapus akun, rekam medis, seluruh tautan QR SOAP aktif, dan salinan SOAP pasien ini yang tersimpan di riwayat dokter dalam HEALTY secara permanen. Ketik HAPUS AKUN untuk melanjutkan.',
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
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Penghapusan akun belum berhasil: $error')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final active = widget.appState.activeAccount;
    final accounts = widget.appState.accountRegistry.accounts;

    return Scaffold(
      backgroundColor: highContrast ? Colors.white : AppColors.surfaceSoft,
      appBar: AppBar(
        title: Text(
          'Profil & Pengaturan',
          style: AppTypography.titleLarge.copyWith(
            color: AppColors.navy800,
            fontWeight: FontWeight.bold,
          ),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
        leading: IconButton(
          icon: const Icon(Icons.arrow_back_ios_new_rounded, size: 20),
          color: AppColors.navy800,
          onPressed: () => Navigator.pop(context),
        ),
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
          physics: const BouncingScrollPhysics(),
          children: [
            // Card 1: Active Profile Hero Card
            FrostedGlassCard(
              radius: 24,
              padding: const EdgeInsets.all(20),
              backgroundColor: highContrast
                  ? Colors.white
                  : Colors.white.withValues(alpha: 0.9),
              borderColor: highContrast ? AppColors.textMain : AppColors.sky200,
              borderWidth: highContrast ? 1.5 : 1,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 10,
                            height: 10,
                            decoration: const BoxDecoration(
                              color: Color(0xFF10B981),
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 8),
                          Text(
                            'SESI PASIEN AKTIF',
                            style: AppTypography.eyebrow.copyWith(
                              color: const Color(0xFF065F46),
                              fontSize: 12,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ],
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: AppColors.sky100,
                          borderRadius: BorderRadius.circular(8),
                          border: Border.all(color: AppColors.sky200),
                        ),
                        child: Text(
                          active?.provider == 'google'
                              ? 'Google Workspace'
                              : 'Email Medis',
                          style: AppTypography.caption.copyWith(
                            color: AppColors.sky600,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  Row(
                    children: [
                      Container(
                        width: 58,
                        height: 58,
                        decoration: BoxDecoration(
                          color: AppColors.sky100,
                          borderRadius: BorderRadius.circular(18),
                          border: Border.all(color: AppColors.sky200),
                        ),
                        child: Center(
                          child: Text(
                            active != null && active.displayName.isNotEmpty
                                ? active.displayName[0].toUpperCase()
                                : 'P',
                            style: AppTypography.titleLarge.copyWith(
                              fontWeight: FontWeight.w900,
                              color: AppColors.navy700,
                              fontSize: 22,
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 16),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              active?.nickname.isNotEmpty == true
                                  ? active!.nickname
                                  : active?.displayName ?? 'Pengguna Pasien',
                              style: AppTypography.titleMedium.copyWith(
                                fontWeight: FontWeight.bold,
                                color: AppColors.navy800,
                                fontSize: 17,
                              ),
                            ),
                            const SizedBox(height: 3),
                            Text(
                              active?.email ?? 'pasien@bantusehat.id',
                              style: AppTypography.bodySmall.copyWith(
                                color: AppColors.textMuted,
                                fontSize: 13,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Text(
                              'Data identitas tersimpan aman',
                              style: AppTypography.caption.copyWith(
                                color: AppColors.textMuted,
                                fontSize: 12,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),

            // Card 2: Multi-Account Switcher Section
            Text(
              'Akun Keluarga di Perangkat',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.bold,
                color: AppColors.navy800,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              'Beralih instan tanpa logout berulang. Sesi klinis terisolasi penuh.',
              style: AppTypography.caption.copyWith(color: AppColors.textMuted),
            ),
            const SizedBox(height: 14),

            if (accounts.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text(
                  'Belum ada akun lain yang tersimpan.',
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textMuted,
                  ),
                ),
              )
            else
              ...accounts.map((acc) {
                final isCurrent = acc.userId == active?.userId;
                return Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 14,
                      vertical: 12,
                    ),
                    decoration: BoxDecoration(
                      color: isCurrent
                          ? AppColors.sky100
                          : (highContrast
                                ? Colors.white
                                : Colors.white.withValues(alpha: 0.85)),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: isCurrent ? AppColors.sky600 : AppColors.sky200,
                        width: isCurrent ? 1.5 : 1,
                      ),
                    ),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 18,
                          backgroundColor: AppColors.sky100,
                          child: Text(
                            acc.displayName.isNotEmpty
                                ? acc.displayName[0].toUpperCase()
                                : 'A',
                            style: TextStyle(
                              color: AppColors.navy700,
                              fontWeight: FontWeight.bold,
                              fontSize: 14,
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                acc.nickname.isNotEmpty
                                    ? acc.nickname
                                    : acc.displayName,
                                style: AppTypography.bodySmall.copyWith(
                                  fontWeight: FontWeight.bold,
                                  color: AppColors.navy800,
                                ),
                              ),
                              Text(
                                acc.email,
                                style: AppTypography.caption.copyWith(
                                  color: AppColors.textMuted,
                                  fontSize: 12,
                                ),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          tooltip: 'Beri atau ubah nama panggilan',
                          onPressed: () =>
                              _editAccountNickname(acc.userId, acc.nickname),
                          icon: const Icon(Icons.edit_outlined, size: 19),
                        ),
                        if (isCurrent)
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 4,
                            ),
                            decoration: BoxDecoration(
                              color: const Color(0xFFDCFCE7),
                              borderRadius: BorderRadius.circular(8),
                            ),
                            child: Text(
                              'Aktif',
                              style: AppTypography.caption.copyWith(
                                color: const Color(0xFF15803D),
                                fontWeight: FontWeight.bold,
                                fontSize: 12,
                              ),
                            ),
                          )
                        else
                          TextButton(
                            onPressed: _isSwitching
                                ? null
                                : () => _handleSwitch(acc.userId),
                            child: const Text(
                              'Beralih',
                              style: TextStyle(fontWeight: FontWeight.bold),
                            ),
                          ),
                      ],
                    ),
                  ),
                );
              }),

            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: _isAddingGoogle ? null : _handleAddGoogle,
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.navy700,
                side: const BorderSide(color: AppColors.sky300),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              icon: _isAddingGoogle
                  ? const SizedBox(
                      width: 20,
                      height: 20,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.add_circle_outline_rounded, size: 20),
              label: const Text(
                '+ Tambahkan Akun Google',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(height: 28),

            // Card 3: Aksesibilitas
            Text(
              'Aksesibilitas & Tampilan',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.bold,
                color: AppColors.navy800,
              ),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: highContrast
                    ? Colors.white
                    : Colors.white.withValues(alpha: 0.85),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(
                  color: highContrast ? AppColors.textMain : AppColors.sky200,
                ),
              ),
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
            const SizedBox(height: 28),

            // Card 4: Privasi Pasien UU PDP No. 27/2022 & Preferensi Notifikasi
            Text(
              'Notifikasi Native & Integrasi Telegram',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.bold,
                color: AppColors.navy800,
              ),
            ),
            const SizedBox(height: 12),
            _buildSystemNotificationCard(highContrast),
            const SizedBox(height: 14),
            _buildTelegramReminderCard(highContrast),
            const SizedBox(height: 24),
            Text(
              'Hak Data Pasien & UU PDP',
              style: AppTypography.titleMedium.copyWith(
                fontWeight: FontWeight.bold,
                color: AppColors.navy800,
              ),
            ),
            const SizedBox(height: 12),
            Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: const Color(0xFFF0FDF4),
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: const Color(0xFF86EFAC)),
              ),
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
                      Text(
                        'Kepatuhan Permenkes No. 24/2022',
                        style: AppTypography.bodySmall.copyWith(
                          fontWeight: FontWeight.bold,
                          color: const Color(0xFF14532D),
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
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: _handleDownloadCopy,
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
                  ),
                ],
              ),
            ),
            const SizedBox(height: 32),
            OutlinedButton.icon(
              onPressed: () => showMedicalProfileSheet(
                context,
                auth: widget.appState.authRepository!,
              ),
              icon: const Icon(Icons.medical_information_outlined),
              label: const Text('Lengkapi / Edit Profil Medis'),
            ),
            const SizedBox(height: 8),
            OutlinedButton.icon(
              onPressed: () => Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const ClinicalInfoScreen()),
              ),
              icon: const Icon(Icons.menu_book_outlined),
              label: const Text('Panduan, Privasi, & Disclaimer Medis'),
            ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: widget.onSignOut,
              child: const Text('Keluar dari Akun Aktif'),
            ),
            TextButton(
              onPressed: widget.onSignOutAll == null
                  ? null
                  : () => widget.onSignOutAll!.call(),
              child: const Text('Keluar dari Semua Akun'),
            ),
            TextButton(
              onPressed: widget.onDeleteAccount == null
                  ? null
                  : _confirmDeleteAccount,
              child: const Text(
                'Hapus Akun & Data (HAPUS AKUN)',
                style: TextStyle(color: Colors.red),
              ),
            ),
            const SizedBox(height: 24),
          ],
        ),
      ),
    );
  }

  Future<void> _editAccountNickname(
    String userId,
    String currentNickname,
  ) async {
    final controller = TextEditingController(text: currentNickname);
    final nickname = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Nama akun keluarga'),
        content: TextField(
          controller: controller,
          maxLength: 32,
          textCapitalization: TextCapitalization.words,
          decoration: const InputDecoration(
            labelText: 'Contoh: Ayah, Ibu, atau Anak',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () =>
                Navigator.pop(dialogContext, controller.text.trim()),
            child: const Text('Simpan'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (nickname == null) return;
    try {
      await widget.appState.setAccountNickname(userId, nickname);
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Nama akun belum dapat disimpan: $error')),
        );
      }
    }
  }

  Widget _buildSystemNotificationCard(bool highContrast) {
    return AnimatedBuilder(
      animation: widget.appState,
      builder: (context, _) {
        final prefs = widget.appState.notificationPreferences;
        return Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            color: highContrast
                ? Colors.white
                : Colors.white.withValues(alpha: 0.88),
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
            ),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Icon(
                    Icons.notifications_active_outlined,
                    color: AppColors.navy800,
                    size: 20,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Notifikasi Sistem & Analisis Inaktivitas',
                      style: AppTypography.bodySmall.copyWith(
                        fontWeight: FontWeight.bold,
                        color: AppColors.navy800,
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 4),
              Text(
                'Terpisah dari Telegram. Mengelola lencana notifikasi di dalam aplikasi dan pengingat pintar saat fitur lama tidak dibuka.',
                style: AppTypography.caption.copyWith(
                  color: AppColors.textMuted,
                ),
              ),
              Material(
                type: MaterialType.transparency,
                child: Column(
                  children: [
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        'Notifikasi Flutter native',
                        style: AppTypography.bodySmall.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      subtitle: Text(
                        'Alarm jadwal di perangkat ini. Isi layar terkunci tetap umum.',
                        style: AppTypography.caption,
                      ),
                      value: _nativeNotificationsEnabled,
                      onChanged: _toggleNativeNotifications,
                    ),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        'Notifikasi In-App Sistem',
                        style: AppTypography.bodySmall.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      subtitle: Text(
                        'Tampilkan saran pemeriksaan dan ringkasan sistem di lonceng aplikasi.',
                        style: AppTypography.caption,
                      ),
                      value: prefs.systemNotificationsEnabled,
                      onChanged: (v) =>
                          widget.appState.updateNotificationPreferences(
                            prefs.copyWith(systemNotificationsEnabled: v),
                          ),
                    ),
                    SwitchListTile.adaptive(
                      contentPadding: EdgeInsets.zero,
                      title: Text(
                        'Pengingat Cerdas Ketidakaktifan',
                        style: AppTypography.bodySmall.copyWith(
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                      subtitle: Text(
                        'Ingatkan jika deteksi dini atau skrining belum dijalankan > ${prefs.inactivityThresholdDays} hari.',
                        style: AppTypography.caption,
                      ),
                      value: prefs.inactivityRemindersEnabled,
                      onChanged: prefs.systemNotificationsEnabled
                          ? (v) =>
                                widget.appState.updateNotificationPreferences(
                                  prefs.copyWith(inactivityRemindersEnabled: v),
                                )
                          : null,
                    ),
                  ],
                ),
              ),
              if (prefs.systemNotificationsEnabled &&
                  prefs.inactivityRemindersEnabled) ...[
                const SizedBox(height: 4),
                Wrap(
                  spacing: 8,
                  children: [
                    for (final days in const [3, 7, 14])
                      ChoiceChip(
                        label: Text('$days hari'),
                        selected: prefs.inactivityThresholdDays == days,
                        onSelected: (_) =>
                            widget.appState.updateNotificationPreferences(
                              prefs.copyWith(inactivityThresholdDays: days),
                            ),
                      ),
                    ActionChip(
                      avatar: const Icon(Icons.auto_awesome_rounded, size: 15),
                      label: const Text('Cek Sekarang'),
                      onPressed: () async {
                        await widget.appState.runSmartInactivityCheck();
                        if (context.mounted) {
                          ScaffoldMessenger.of(context).showSnackBar(
                            SnackBar(
                              content: Text(
                                'Analisis selesai (${widget.appState.unreadNotificationCount} belum dibaca).',
                              ),
                            ),
                          );
                        }
                      },
                    ),
                  ],
                ),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildTelegramReminderCard(bool highContrast) {
    final hasPhone =
        _telegramStatus.hasPhoneNumber &&
        (_telegramStatus.phoneNumber?.isNotEmpty ?? false);
    final isLinked = _telegramStatus.isLinked;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: highContrast ? Colors.white : const Color(0xFFF0F9FF),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(
          color: highContrast ? Colors.black : const Color(0xFFBAE6FD),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.send_rounded,
                color: Color(0xFF0284C7),
                size: 20,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'Pengingat via Telegram (@${_telegramStatus.botUsername})',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppColors.navy800,
                  ),
                ),
              ),
              IconButton(
                tooltip: 'Muat ulang status Telegram',
                onPressed: _isLoadingTelegram ? null : _loadTelegramStatus,
                icon: const Icon(Icons.refresh_rounded, size: 18),
              ),
            ],
          ),
          Text(
            'Simpan Nomor HP terlebih dahulu untuk menautkan bot pengingat Telegram tanpa mengetik /start.',
            style: AppTypography.caption.copyWith(color: AppColors.textMuted),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _phoneController,
            keyboardType: TextInputType.phone,
            decoration: InputDecoration(
              labelText: 'Nomor HP (08xxx / +628xxx)',
              filled: true,
              fillColor: Colors.white,
              border: OutlineInputBorder(
                borderRadius: BorderRadius.circular(12),
              ),
              isDense: true,
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _selectedTimezone,
                  decoration: InputDecoration(
                    labelText: 'Zona Waktu',
                    filled: true,
                    fillColor: Colors.white,
                    border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(12),
                    ),
                    isDense: true,
                  ),
                  items: const [
                    DropdownMenuItem(
                      value: 'Asia/Jakarta',
                      child: Text('WIB (Jakarta)'),
                    ),
                    DropdownMenuItem(
                      value: 'Asia/Makassar',
                      child: Text('WITA (Makassar)'),
                    ),
                    DropdownMenuItem(
                      value: 'Asia/Jayapura',
                      child: Text('WIT (Jayapura)'),
                    ),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _selectedTimezone = v);
                  },
                ),
              ),
              const SizedBox(width: 8),
              ElevatedButton(
                onPressed: _isSavingPhone ? null : _handleSavePhone,
                style: ElevatedButton.styleFrom(
                  backgroundColor: AppColors.navy800,
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                child: Text(_isSavingPhone ? '...' : 'Simpan'),
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (!hasPhone)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFFFFBEB),
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: const Color(0xFFFDE68A)),
              ),
              child: Text(
                'Simpan Nomor HP terlebih dahulu untuk memunculkan tombol Hubungkan Telegram.',
                style: AppTypography.caption.copyWith(
                  color: const Color(0xFF92400E),
                  fontWeight: FontWeight.w600,
                ),
              ),
            )
          else if (!isLinked)
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _openTelegramWebConnect,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0284C7),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.login_rounded, size: 18),
                label: const Text(
                  'Login with Telegram (via Browser)',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 12.5),
                ),
              ),
            )
          else ...[
            Material(
              type: MaterialType.transparency,
              child: SwitchListTile.adaptive(
                contentPadding: EdgeInsets.zero,
                title: Text(
                  'Terhubung ${_telegramStatus.telegramUsername != null ? '(@${_telegramStatus.telegramUsername})' : ''}',
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.bold,
                  ),
                ),
                subtitle: Text(
                  _telegramStatus.notificationsEnabled
                      ? 'Notifikasi pengingat Telegram aktif'
                      : 'Notifikasi pengingat Telegram dijeda',
                  style: AppTypography.caption,
                ),
                value: _telegramStatus.notificationsEnabled,
                onChanged: _handleToggleTelegram,
              ),
            ),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: _isSendingTelegramTest
                      ? null
                      : _handleSendTelegramTest,
                  icon: const Icon(
                    Icons.notifications_active_outlined,
                    size: 16,
                  ),
                  label: Text(
                    _isSendingTelegramTest ? 'Mengirim...' : 'Tes Notifikasi',
                  ),
                ),
                TextButton(
                  onPressed: _handleUnlinkTelegram,
                  child: const Text(
                    'Putuskan',
                    style: TextStyle(color: Colors.red),
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/services/telegram_notification_service.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../controllers/telegram_link_controller.dart';
import '../../state/healty_app_state.dart';

/// Kartu pengingat Telegram: simpan nomor HP, hubungkan bot, tes, dan putuskan.
class SettingsTelegramCard extends StatefulWidget {
  const SettingsTelegramCard({super.key, required this.appState});

  final HealtyAppState appState;

  @override
  State<SettingsTelegramCard> createState() => _SettingsTelegramCardState();
}

class _SettingsTelegramCardState extends State<SettingsTelegramCard> {
  late final TelegramNotificationService _telegramService;
  TelegramLinkController? _telegramLink;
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
    _loadTelegramStatus();
  }

  @override
  void dispose() {
    _telegramLink?.dispose();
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

  Future<void> _connectTelegram() async {
    final controller = _telegramLink ??= TelegramLinkController(
      service: _telegramService,
      openUrl: (uri) => launchUrl(uri, mode: LaunchMode.externalApplication),
    );
    await controller.start();
    if (!mounted) return;
    if (controller.state == TelegramLinkState.linked) {
      await _loadTelegramStatus();
    } else if (controller.errorMessage != null) {
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(controller.errorMessage!)));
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

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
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
              Container(
                width: 40,
                height: 40,
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF38BDF8), Color(0xFF0284C7)],
                  ),
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.send_rounded,
                  color: Colors.white,
                  size: 20,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Pengingat via Telegram',
                      style: AppTypography.bodySmall.copyWith(
                        fontWeight: FontWeight.w800,
                        color: AppColors.navy800,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 8,
                        vertical: 2,
                      ),
                      decoration: BoxDecoration(
                        color: isLinked
                            ? const Color(0xFFD1FAE5)
                            : const Color(0xFFE2E8F0),
                        borderRadius: BorderRadius.circular(99),
                      ),
                      child: Text(
                        isLinked ? 'Terhubung' : 'Belum terhubung',
                        style: AppTypography.caption.copyWith(
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                          color: isLinked
                              ? const Color(0xFF065F46)
                              : AppColors.textMuted,
                        ),
                      ),
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Muat ulang status Telegram',
                onPressed: _isLoadingTelegram ? null : _loadTelegramStatus,
                icon: const Icon(Icons.refresh_rounded, size: 18),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Bot @${_telegramStatus.botUsername}. Simpan Nomor HP terlebih dahulu untuk menautkan bot pengingat Telegram tanpa mengetik /start.',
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
          if (!isLinked)
            SizedBox(
              width: double.infinity,
              child: ElevatedButton.icon(
                onPressed: _connectTelegram,
                style: ElevatedButton.styleFrom(
                  backgroundColor: const Color(0xFF0284C7),
                  foregroundColor: Colors.white,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                ),
                icon: const Icon(Icons.login_rounded, size: 18),
                label: const Text(
                  'Hubungkan Telegram',
                  style: TextStyle(fontWeight: FontWeight.bold, fontSize: 14),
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
                  icon: _isSendingTelegramTest
                      ? const SkeletonAction()
                      : const Icon(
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

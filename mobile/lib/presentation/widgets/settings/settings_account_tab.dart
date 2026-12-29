import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/config/feature_flags.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../../domain/entities/multi_account_session.dart';
import '../../state/healty_app_state.dart';
import '../auth/google_demo_notice.dart';
import 'settings_common.dart';

/// Tab "Akun": sesi aktif, akun keluarga di perangkat, dan tombol keluar.
class SettingsAccountTab extends StatefulWidget {
  const SettingsAccountTab({
    super.key,
    required this.appState,
    this.onSignOut,
    this.onSignOutAll,
    this.showFamilyAccounts = true,
  });

  final HealtyAppState appState;
  final VoidCallback? onSignOut;
  final Future<void> Function()? onSignOutAll;

  /// Beralih akun keluarga & tambah akun Google: khusus pasien, tidak untuk dokter/admin.
  final bool showFamilyAccounts;

  @override
  State<SettingsAccountTab> createState() => _SettingsAccountTabState();
}

class _SettingsAccountTabState extends State<SettingsAccountTab> {
  bool _isSwitching = false;
  bool _isAddingGoogle = false;
  String? _communityAvatarUrl;

  @override
  void initState() {
    super.initState();
    _loadCommunityAvatar();
  }

  // Foto profil komunitas (bila sudah diunggah) dipakai juga di sini, agar satu foto untuk satu akun.
  Future<void> _loadCommunityAvatar() async {
    try {
      final member = await widget.appState.communityRepository.fetchMeTyped();
      if (mounted) setState(() => _communityAvatarUrl = member.avatarUrl);
    } catch (_) {
      // Abaikan: tampilkan inisial bila profil komunitas belum dapat dimuat.
    }
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(message)));
  }

  Future<void> _switchTo(String userId) async {
    setState(() => _isSwitching = true);
    HapticFeedback.selectionClick();
    try {
      await widget.appState.switchAccount(userId);
      _toast('Berhasil beralih akun keluarga.');
    } finally {
      if (mounted) setState(() => _isSwitching = false);
    }
  }

  Future<void> _addGoogle() async {
    if (_isAddingGoogle) return;
    HapticFeedback.selectionClick();
    setState(() => _isAddingGoogle = true);
    try {
      await widget.appState.addGoogleAccount();
      _toast('Akun Google berhasil ditambahkan.');
    } catch (error) {
      _toast('Tidak dapat menambahkan akun Google: $error');
    } finally {
      if (mounted) setState(() => _isAddingGoogle = false);
    }
  }

  Future<void> _editNickname(String userId, String current) async {
    final controller = TextEditingController(text: current);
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
      _toast('Nama akun belum dapat disimpan: $error');
    }
  }

  @override
  Widget build(BuildContext context) {
    final active = widget.appState.activeAccount;
    final accounts = widget.appState.accountRegistry.accounts;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _ActiveAccountCard(active: active, avatarUrl: _communityAvatarUrl),
        if (widget.showFamilyAccounts) ...[
          const SizedBox(height: 22),
          const SettingsSectionHeader(
            'Akun Keluarga di Perangkat',
            subtitle: 'Beralih instan tanpa logout berulang. Sesi klinis terisolasi penuh.',
          ),
          if (accounts.isEmpty)
            Text(
              'Belum ada akun lain yang tersimpan.',
              style: AppTypography.caption.copyWith(color: AppColors.textMuted),
            )
          else
            for (final acc in accounts)
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: _AccountRow(
                  account: acc,
                  isCurrent: acc.userId == active?.userId,
                  switching: _isSwitching,
                  onSwitch: () => _switchTo(acc.userId),
                  onEdit: () => _editNickname(acc.userId, acc.nickname),
                ),
              ),
          const SizedBox(height: 4),
          OutlinedButton.icon(
            onPressed: _isAddingGoogle || !kGoogleSignInEnabled
                ? null
                : _addGoogle,
            style: OutlinedButton.styleFrom(
              foregroundColor: AppColors.navy700,
              side: const BorderSide(color: AppColors.sky300),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(16),
              ),
              padding: const EdgeInsets.symmetric(vertical: 14),
            ),
            icon: _isAddingGoogle
                ? const SizedBox(width: 20, height: 20, child: SkeletonAction())
                : const Icon(Icons.add_circle_outline_rounded, size: 20),
            label: const Text(
              '+ Tambahkan Akun Google',
              style: TextStyle(fontWeight: FontWeight.bold),
            ),
          ),
          if (!kGoogleSignInEnabled) ...[
            const SizedBox(height: 8),
            const GoogleDemoNotice(),
          ],
        ],
        const SizedBox(height: 22),
        SettingsCard(
          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
          child: Material(
            type: MaterialType.transparency,
            child: Column(
              children: [
                ListTile(
                  leading: const Icon(Icons.logout_rounded),
                  title: const Text('Keluar dari Akun Aktif'),
                  onTap: widget.onSignOut,
                ),
                const Divider(height: 1),
                ListTile(
                  leading: const Icon(Icons.logout_rounded),
                  title: const Text('Keluar dari Semua Akun'),
                  enabled: widget.onSignOutAll != null,
                  onTap: widget.onSignOutAll == null
                      ? null
                      : () => widget.onSignOutAll!.call(),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _ActiveAccountCard extends StatelessWidget {
  const _ActiveAccountCard({required this.active, this.avatarUrl});

  final StoredAccountSession? active;

  /// Foto profil komunitas; dipakai bila ada, menggantikan inisial.
  final String? avatarUrl;

  @override
  Widget build(BuildContext context) {
    final name = active?.nickname.isNotEmpty == true
        ? active!.nickname
        : active?.displayName ?? 'Pengguna Pasien';
    return SettingsCard(
      padding: const EdgeInsets.all(18),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const _Dot(),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'SESI PASIEN AKTIF',
                  style: AppTypography.eyebrow.copyWith(
                    color: const Color(0xFF065F46),
                    fontSize: 14,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ),
              _Badge(
                active?.provider == 'google'
                    ? 'Google Workspace'
                    : 'Email Medis',
              ),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              avatarUrl != null && avatarUrl!.isNotEmpty
                  ? ClipRRect(
                      borderRadius: BorderRadius.circular(56 / 3),
                      child: Image.network(
                        avatarUrl!,
                        width: 56,
                        height: 56,
                        fit: BoxFit.cover,
                        errorBuilder: (context, error, stackTrace) => _Initial(
                          text: active != null && active!.displayName.isNotEmpty
                              ? active!.displayName[0].toUpperCase()
                              : 'P',
                          size: 56,
                        ),
                      ),
                    )
                  : _Initial(
                      text: active != null && active!.displayName.isNotEmpty
                          ? active!.displayName[0].toUpperCase()
                          : 'P',
                      size: 56,
                    ),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      name,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.titleMedium.copyWith(
                        fontWeight: FontWeight.bold,
                        color: AppColors.navy800,
                        fontSize: 19,
                      ),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      active?.email ?? 'pasien@bantusehat.id',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.bodySmall.copyWith(
                        color: AppColors.textMuted,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Data identitas tersimpan aman',
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMuted,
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
    );
  }
}

class _AccountRow extends StatelessWidget {
  const _AccountRow({
    required this.account,
    required this.isCurrent,
    required this.switching,
    required this.onSwitch,
    required this.onEdit,
  });

  final StoredAccountSession account;
  final bool isCurrent;
  final bool switching;
  final VoidCallback onSwitch;
  final VoidCallback onEdit;

  @override
  Widget build(BuildContext context) {
    return SettingsCard(
      tint: isCurrent ? AppColors.sky100 : null,
      borderColor: isCurrent ? AppColors.sky600 : null,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      child: Row(
        children: [
          _Initial(
            text: account.displayName.isNotEmpty
                ? account.displayName[0].toUpperCase()
                : 'A',
            size: 38,
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  account.nickname.isNotEmpty
                      ? account.nickname
                      : account.displayName,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.bodySmall.copyWith(
                    fontWeight: FontWeight.bold,
                    color: AppColors.navy800,
                  ),
                ),
                Text(
                  account.email,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textMuted,
                    fontSize: 14,
                  ),
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: 'Beri atau ubah nama panggilan',
            onPressed: onEdit,
            icon: const Icon(Icons.edit_outlined, size: 19),
          ),
          if (isCurrent)
            const _Badge(
              'Aktif',
              background: Color(0xFFDCFCE7),
              color: Color(0xFF15803D),
            )
          else
            TextButton(
              onPressed: switching ? null : onSwitch,
              child: const Text(
                'Beralih',
                style: TextStyle(fontWeight: FontWeight.bold),
              ),
            ),
        ],
      ),
    );
  }
}

class _Dot extends StatelessWidget {
  const _Dot();

  @override
  Widget build(BuildContext context) => Container(
    width: 10,
    height: 10,
    decoration: const BoxDecoration(
      color: Color(0xFF10B981),
      shape: BoxShape.circle,
    ),
  );
}

class _Initial extends StatelessWidget {
  const _Initial({required this.text, required this.size});

  final String text;
  final double size;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      color: AppColors.sky100,
      borderRadius: BorderRadius.circular(size / 3),
      border: Border.all(color: AppColors.sky200),
    ),
    child: Center(
      child: Text(
        text,
        style: AppTypography.titleLarge.copyWith(
          fontWeight: FontWeight.w900,
          color: AppColors.navy700,
          fontSize: size * 0.4,
        ),
      ),
    ),
  );
}

class _Badge extends StatelessWidget {
  const _Badge(
    this.label, {
    this.background = AppColors.sky100,
    this.color = AppColors.sky600,
  });

  final String label;
  final Color background;
  final Color color;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
    decoration: BoxDecoration(
      color: background,
      borderRadius: BorderRadius.circular(8),
    ),
    child: Text(
      label,
      style: AppTypography.caption.copyWith(
        color: color,
        fontWeight: FontWeight.bold,
        fontSize: 14,
      ),
    ),
  );
}

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../domain/entities/patient_consent_entity.dart';

class PrivacyConsentScreen extends StatefulWidget {
  final PatientConsentEntity? status;
  final String? loadError;
  final Future<void> Function() onAccept;
  final Future<void> Function() onRetry;
  final Future<void> Function() onDeleteAccount;
  final VoidCallback onSignOut;
  final VoidCallback onEmergency;

  const PrivacyConsentScreen({
    super.key,
    required this.status,
    required this.loadError,
    required this.onAccept,
    required this.onRetry,
    required this.onDeleteAccount,
    required this.onSignOut,
    required this.onEmergency,
  });

  @override
  State<PrivacyConsentScreen> createState() => _PrivacyConsentScreenState();
}

class _PrivacyConsentScreenState extends State<PrivacyConsentScreen> {
  bool _noticeRead = false;
  bool _healthDataAccepted = false;
  bool _aiProcessingAcknowledged = false;
  bool _busy = false;
  String? _error;

  @override
  void didUpdateWidget(covariant PrivacyConsentScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.status?.noticeVersion == widget.status?.noticeVersion) {
      return;
    }
    _noticeRead = false;
    _healthDataAccepted = false;
    _aiProcessingAcknowledged = false;
    _error = null;
  }

  Future<void> _deleteAccount() async {
    final controller = TextEditingController();
    bool hasConfirmationPhrase() =>
        controller.text.trim().toUpperCase() == 'HAPUS AKUN';
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          scrollable: true,
          title: const Text('Hapus akun dan data?'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text(
                'Data aktif akun dan foto medis akan dihapus. Tindakan ini tidak dapat dibatalkan.',
              ),
              const SizedBox(height: 12),
              TextField(
                controller: controller,
                textCapitalization: TextCapitalization.characters,
                autocorrect: false,
                enableSuggestions: false,
                textInputAction: TextInputAction.done,
                decoration: const InputDecoration(
                  labelText: 'Ketik HAPUS AKUN',
                ),
                onChanged: (_) => setDialogState(() {}),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext, false),
              child: const Text('Batal'),
            ),
            FilledButton(
              onPressed: hasConfirmationPhrase()
                  ? () => Navigator.pop(dialogContext, true)
                  : null,
              child: const Text('Hapus permanen'),
            ),
          ],
        ),
      ),
    );
    final phraseMatches = hasConfirmationPhrase();
    controller.dispose();
    if (confirmed != true || !phraseMatches || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onDeleteAccount();
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Penghapusan belum berhasil. Jika diminta, masuk kembali lalu ulangi.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _accept() async {
    if (_busy ||
        !_noticeRead ||
        !_healthDataAccepted ||
        !_aiProcessingAcknowledged) {
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onAccept();
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Persetujuan belum tersimpan. Fitur kesehatan tetap terkunci; periksa koneksi lalu coba lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _retryConsentStatus() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onRetry();
    } catch (_) {
      if (mounted) {
        setState(
          () => _error = 'Status persetujuan masih belum dapat dimuat. Periksa koneksi lalu coba lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    return Scaffold(
      backgroundColor: Colors.transparent,
      body: GlassBackdrop(
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: BoxConstraints(
                maxWidth: 620,
                maxHeight: MediaQuery.sizeOf(context).height - 40,
              ),
              child: Padding(
                padding: EdgeInsets.all(compactWidth ? 12 : 20),
                child: widget.status == null
                    ? _buildUnavailable(context)
                    : _buildNotice(context, widget.status!),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildUnavailable(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      padding: EdgeInsets.all(MediaQuery.sizeOf(context).width < 380 ? 16 : 24),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Icon(
              Icons.privacy_tip_outlined,
              size: 46,
              color: highContrast ? AppColors.textMain : AppColors.navy800,
            ),
            const SizedBox(height: 16),
            Semantics(
              header: true,
              child: Text(
                'Privasi belum dapat diverifikasi',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
            ),
            const SizedBox(height: 10),
            Semantics(
              liveRegion: _error != null || widget.loadError != null,
              child: Text(
                _error ?? widget.loadError ?? 'Status persetujuan belum tersedia. Coba lagi sebelum melanjutkan.',
                style: _error == null
                    ? null
                    : TextStyle(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.rose500,
                      ),
              ),
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _busy ? null : _retryConsentStatus,
              child: _busy
                  ? Semantics(
                      liveRegion: true,
                      label: 'Memeriksa status persetujuan privasi.',
                      child: ExcludeSemantics(
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const SizedBox.square(
                              dimension: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Text('Memeriksa…', style: AppTypography.button),
                          ],
                        ),
                      ),
                    )
                  : const Text('Coba lagi'),
            ),
            OutlinedButton.icon(
              onPressed: widget.onEmergency,
              style: OutlinedButton.styleFrom(
                foregroundColor: highContrast
                    ? AppColors.textMain
                    : AppColors.rose500,
                minimumSize: const Size.fromHeight(48),
                side: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.rose500,
                  width: highContrast ? 1.5 : 1,
                ),
              ),
              icon: const Icon(Icons.emergency_rounded),
              label: const Text('Butuh bantuan darurat?'),
            ),
            OutlinedButton(
              onPressed: _busy ? null : _deleteAccount,
              child: const Text('Hapus akun dan data'),
            ),
            TextButton(
              onPressed: _busy ? null : widget.onSignOut,
              child: const Text('Keluar dari akun'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildNotice(BuildContext context, PatientConsentEntity status) {
    final highContrast = MediaQuery.highContrastOf(context);
    final compactWidth = MediaQuery.sizeOf(context).width < 380;
    final canContinue =
        _noticeRead && _healthDataAccepted && _aiProcessingAcknowledged;
    return FrostedGlassCard(
      enableDoubleBezel: !highContrast,
      padding: EdgeInsets.all(compactWidth ? 16 : 20),
      child: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Row(
              children: [
                Container(
                  width: 46,
                  height: 46,
                  decoration: BoxDecoration(
                    color: highContrast ? Colors.white : AppColors.sky100,
                    borderRadius: BorderRadius.circular(15),
                    border: Border.all(
                      color: highContrast
                          ? AppColors.navy800
                          : AppColors.sky200,
                      width: highContrast ? 1.5 : 1,
                    ),
                  ),
                  child: Icon(
                    Icons.health_and_safety_outlined,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    size: 25,
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Semantics(
                    header: true,
                    child: Text(
                      status.noticeTitle,
                      style: Theme.of(context).textTheme.headlineMedium,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 8),
            Align(
              alignment: Alignment.centerLeft,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 5,
                ),
                decoration: BoxDecoration(
                  color: highContrast ? Colors.white : AppColors.sky100,
                  borderRadius: BorderRadius.circular(999),
                  border: Border.all(
                    color: highContrast ? AppColors.textMain : AppColors.sky200,
                    width: highContrast ? 1.5 : 1,
                  ),
                ),
                child: Text(
                  'Pemberitahuan versi ${status.noticeVersion}',
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.navy800,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: widget.onEmergency,
              style: OutlinedButton.styleFrom(
                foregroundColor: highContrast
                    ? AppColors.textMain
                    : AppColors.rose500,
                minimumSize: const Size.fromHeight(48),
                side: BorderSide(
                  color: highContrast ? AppColors.textMain : AppColors.rose500,
                  width: highContrast ? 1.5 : 1,
                ),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              icon: const Icon(Icons.emergency_rounded),
              label: const Text('Buka bantuan darurat'),
            ),
            const SizedBox(height: 4),
            Text(
              'Panggilan 119 dan kartu medis ICE tersedia tanpa menyetujui pemrosesan data.',
              textAlign: TextAlign.center,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                color: highContrast ? AppColors.textMain : AppColors.textMuted,
              ),
            ),
            const SizedBox(height: 14),
            Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                for (final section in status.noticeSections) ...[
                  Container(
                    width: double.infinity,
                    margin: const EdgeInsets.only(bottom: 8),
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : Colors.white.withValues(alpha: 0.76),
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.sky200,
                        width: highContrast ? 1.5 : 1,
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Semantics(
                          header: true,
                          child: Text(
                            section.heading,
                            style: Theme.of(context).textTheme.titleMedium
                                ?.copyWith(
                                  color: highContrast
                                      ? AppColors.textMain
                                      : AppColors.navy800,
                                  fontWeight: FontWeight.w700,
                                ),
                          ),
                        ),
                        const SizedBox(height: 5),
                        Text(
                          section.body,
                          style: Theme.of(context).textTheme.bodyMedium
                              ?.copyWith(height: 1.45),
                        ),
                      ],
                    ),
                  ),
                ],
                const SizedBox(height: 14),
                _check(
                  value: _noticeRead,
                  label: 'Saya sudah membaca pemberitahuan privasi versi ini.',
                  onChanged: (value) => setState(() => _noticeRead = value),
                ),
                _check(
                  value: _healthDataAccepted,
                  label: 'Saya setuju data kesehatan yang saya kirim diproses untuk fitur skrining dan riwayat akun.',
                  onChanged: (value) =>
                      setState(() => _healthDataAccepted = value),
                ),
                _check(
                  value: _aiProcessingAcknowledged,
                  label: 'Saya memahami permintaan AI dapat diproses oleh Google Gemini sesuai pemberitahuan di atas.',
                  onChanged: (value) =>
                      setState(() => _aiProcessingAcknowledged = value),
                ),
              ],
            ),
            if (_error != null) ...[
              const SizedBox(height: 12),
              Align(
                alignment: Alignment.centerLeft,
                child: Semantics(
                  liveRegion: true,
                  child: Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: highContrast
                          ? Colors.white
                          : AppColors.rose500.withValues(alpha: 0.08),
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.rose500,
                        width: highContrast ? 1.5 : 1,
                      ),
                    ),
                    child: Text(
                      _error!,
                      style: TextStyle(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.rose500,
                      ),
                    ),
                  ),
                ),
              ),
            ],
            if (!canContinue) ...[
              const SizedBox(height: 10),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Icon(
                    Icons.info_outline_rounded,
                    size: 17,
                    color: highContrast
                        ? AppColors.textMain
                        : AppColors.textMuted,
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Text(
                      'Centang ketiga pernyataan di atas untuk melanjutkan.',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: highContrast
                            ? AppColors.textMain
                            : AppColors.textMuted,
                      ),
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: FilledButton(
                onPressed: _busy || !canContinue ? null : _accept,
                child: _busy
                    ? Semantics(
                        liveRegion: true,
                        label: 'Menyimpan persetujuan privasi.',
                        child: ExcludeSemantics(
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              SizedBox.square(
                                dimension: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: highContrast
                                      ? AppColors.textMuted
                                      : Colors.white,
                                ),
                              ),
                              const SizedBox(width: 10),
                              Text(
                                'Menyimpan persetujuan…',
                                style: AppTypography.button.copyWith(
                                  color: highContrast
                                      ? AppColors.textMuted
                                      : Colors.white,
                                ),
                              ),
                            ],
                          ),
                        ),
                      )
                    : const Text('Saya setuju dan lanjut'),
              ),
            ),
            TextButton(
              onPressed: _busy ? null : _deleteAccount,
              child: const Text('Hapus akun dan data'),
            ),
            TextButton(
              onPressed: _busy ? null : widget.onSignOut,
              child: const Text('Saya tidak setuju — keluar'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _check({
    required bool value,
    required String label,
    required ValueChanged<bool> onChanged,
  }) {
    final highContrast = MediaQuery.highContrastOf(context);
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      decoration: BoxDecoration(
        color: value
            ? highContrast
                  ? Colors.white
                  : AppColors.sky100
            : highContrast
            ? Colors.white
            : Colors.white.withValues(alpha: 0.76),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: value
              ? highContrast
                    ? AppColors.textMain
                    : AppColors.sky500
              : highContrast
              ? AppColors.textMain
              : AppColors.sky200,
          width: highContrast ? 1.5 : 1,
        ),
      ),
      child: Material(
        color: Colors.transparent,
        child: CheckboxListTile(
          contentPadding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
          value: value,
          onChanged: _busy ? null : (next) => onChanged(next ?? false),
          controlAffinity: ListTileControlAffinity.leading,
          activeColor: highContrast ? AppColors.textMain : AppColors.navy800,
          checkboxShape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(5),
          ),
          title: Text(
            label,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(height: 1.4),
          ),
        ),
      ),
    );
  }
}

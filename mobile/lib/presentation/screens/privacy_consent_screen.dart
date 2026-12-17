import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/widgets/brand_mark.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/entities/patient_consent_entity.dart';
import '../widgets/consent/confirm_delete_account_dialog.dart';
import '../widgets/consent/privacy_notice_content.dart';

class PrivacyConsentScreen extends StatefulWidget {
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

  final PatientConsentEntity? status;
  final String? loadError;
  final Future<void> Function() onAccept;
  final Future<void> Function() onRetry;
  final Future<void> Function() onDeleteAccount;
  final VoidCallback onSignOut;
  final VoidCallback onEmergency;

  @override
  State<PrivacyConsentScreen> createState() => _PrivacyConsentScreenState();
}

class _PrivacyConsentScreenState extends State<PrivacyConsentScreen> {
  bool _noticeRead = false;
  bool _healthDataAccepted = false;
  bool _aiProcessingAcknowledged = false;
  bool _busy = false;
  String? _error;

  bool get _canContinue =>
      _noticeRead && _healthDataAccepted && _aiProcessingAcknowledged;

  @override
  void didUpdateWidget(covariant PrivacyConsentScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.status?.noticeVersion == widget.status?.noticeVersion) return;
    _noticeRead = false;
    _healthDataAccepted = false;
    _aiProcessingAcknowledged = false;
    _error = null;
  }

  Future<void> _accept() async {
    if (_busy || !_canContinue) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onAccept();
    } catch (_) {
      if (mounted) {
        setState(
          () => _error =
              'Persetujuan belum tersimpan. Periksa koneksi lalu coba lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _retry() async {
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
          () => _error = 'Status privasi belum dapat dimuat. Periksa koneksi lalu coba lagi.',
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _deleteAccount() async {
    if (_busy || !await confirmDeleteAccount(context) || !mounted) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.onDeleteAccount();
    } catch (_) {
      if (mounted) {
        setState(() => _error = 'Akun belum dapat dihapus. Coba lagi.');
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final status = widget.status;
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: AppColors.canvasBg,
        body: GlassBackdrop(
          child: SafeArea(
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 680),
                child: status == null
                    ? _unavailable(context)
                    : _notice(context, status),
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _notice(BuildContext context, PatientConsentEntity status) {
    return Column(
      children: [
        _header(context),
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 22),
            children: [
              Text(
                '${status.noticeTitle} · Versi ${status.noticeVersion}',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: AppColors.sky600,
                  fontWeight: FontWeight.w700,
                ),
              ),
              const SizedBox(height: 14),
              PrivacyNoticeContent(
                status: status,
                noticeRead: _noticeRead,
                healthDataAccepted: _healthDataAccepted,
                aiProcessingAcknowledged: _aiProcessingAcknowledged,
                busy: _busy,
                onNoticeReadChanged: (value) =>
                    setState(() => _noticeRead = value),
                onHealthDataChanged: (value) =>
                    setState(() => _healthDataAccepted = value),
                onAiProcessingChanged: (value) =>
                    setState(() => _aiProcessingAcknowledged = value),
              ),
            ],
          ),
        ),
        _footer(context),
      ],
    );
  }

  Widget _header(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 14, 20, 14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const BrandMark(size: 38),
              const SizedBox(width: 9),
              Expanded(
                child: Text(
                  'BantuSehat',
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              TextButton(
                onPressed: widget.onEmergency,
                child: const Text('SOS 119'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          Text(
            'Sebelum melanjutkan',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            'Baca ketentuan dan pilih persetujuan Anda.',
            style: Theme.of(context).textTheme.bodyMedium
                ?.copyWith(color: AppColors.textMuted, height: 1.4),
          ),
        ],
      ),
    );
  }

  Widget _footer(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: AppColors.sky200)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (_error != null) ...[
            Text(
              _error!,
              style: Theme.of(context).textTheme.bodySmall
                  ?.copyWith(color: AppColors.rose600),
            ),
            const SizedBox(height: 8),
          ],
          FilledButton(
            onPressed: _busy || !_canContinue ? null : _accept,
            style: FilledButton.styleFrom(
              backgroundColor: AppColors.navy800,
              foregroundColor: Colors.white,
              minimumSize: const Size.fromHeight(50),
            ),
            child: SkeletonLabel('Setujui & lanjutkan', busy: _busy),
          ),
          const SizedBox(height: 3),
          Wrap(
            alignment: WrapAlignment.spaceBetween,
            children: [
              TextButton(
                onPressed: _busy ? null : widget.onSignOut,
                child: const Text('Tidak setuju · keluar'),
              ),
              TextButton(
                onPressed: _busy ? null : _deleteAccount,
                child: const Text('Hapus akun'),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _unavailable(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(20),
      children: [
        const SizedBox(height: 36),
        const Align(
          alignment: Alignment.centerLeft,
          child: BrandMark(size: 58),
        ),
        const SizedBox(height: 24),
        Text(
          'Privasi belum dapat diverifikasi',
          style: Theme.of(context).textTheme.headlineSmall
              ?.copyWith(color: AppColors.navy800, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 8),
        Text(
          _error ?? widget.loadError ?? 'Status persetujuan belum tersedia. Coba lagi sebelum melanjutkan.',
          style: Theme.of(context).textTheme.bodyMedium
              ?.copyWith(color: AppColors.textMuted),
        ),
        const SizedBox(height: 22),
        FilledButton(
          onPressed: _busy ? null : _retry,
          child: SkeletonLabel('Coba lagi', busy: _busy),
        ),
        const SizedBox(height: 12),
        TextButton(
          onPressed: widget.onEmergency,
          child: const Text('Darurat? Hubungi 119'),
        ),
        TextButton(
          onPressed: _busy ? null : widget.onSignOut,
          child: const Text('Keluar akun'),
        ),
        TextButton(
          onPressed: _busy ? null : _deleteAccount,
          child: const Text('Hapus akun dan data'),
        ),
      ],
    );
  }
}

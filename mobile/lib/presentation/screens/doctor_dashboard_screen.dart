import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/button_in_button.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../../domain/services/soap_share_token_parser.dart';
import '../controllers/doctor_application_controller.dart';
import '../controllers/doctor_workspace_controller.dart';
import '../state/healty_app_state.dart';
import '../widgets/doctor/doctor_workspace_scaffold.dart';
import '../widgets/doctor_application_card.dart';
import 'community_screen.dart';
import 'doctor_handshake_review_screen.dart';
import 'doctor_soap_screen.dart';
import 'shared_soap_screen.dart';

/// Portal Dokter (menu utama): ringkasan praktik, verifikasi, dan pintasan alat dokter.
/// Permintaan konsultasi dan kalender jadwal berada di menu tersendiri.
class DoctorDashboardScreen extends StatefulWidget {
  final HealtyAppState appState;

  const DoctorDashboardScreen({super.key, required this.appState});

  @override
  State<DoctorDashboardScreen> createState() => _DoctorDashboardScreenState();
}

class _DoctorDashboardScreenState extends State<DoctorDashboardScreen> {
  late final DoctorWorkspaceController _ws = DoctorWorkspaceController(
    repository: widget.appState.communityRepository,
  );
  late final DoctorApplicationController _apply;

  @override
  void initState() {
    super.initState();
    _apply = ServiceLocator.doctorApplicationController(
      repository: widget.appState.communityRepository,
      reload: _ws.load,
    );
    _ws.addListener(_syncApplication);
    unawaited(_ws.load());
  }

  @override
  void dispose() {
    _ws.removeListener(_syncApplication);
    _ws.dispose();
    _apply.dispose();
    super.dispose();
  }

  void _syncApplication() {
    final me = _ws.me;
    if (me == null) return;
    _apply.update(
      role: me.role,
      doctorStatus: me.doctorStatus,
      note: me.verificationNote,
    );
  }

  Future<void> _openSharedSoapDialog() async {
    final controller = TextEditingController();
    final link = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Buka SOAP bersama'),
        content: TextField(
          controller: controller,
          autofocus: true,
          decoration: const InputDecoration(
            labelText: 'Tempel tautan SOAP dari pasien',
            hintText: 'https://…/soap/share#token=…',
          ),
          minLines: 1,
          maxLines: 3,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: const Text('Batal'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(dialogContext).pop(controller.text),
            child: const Text('Buka'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (!mounted || link == null) return;
    final token = extractSoapShareToken(link);
    if (token == null) {
      showDoctorNotice(
        context,
        'Tautan SOAP tidak valid. Minta pasien membagikan ulang.',
      );
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => SharedSoapScreen(
          token: token,
          auth: widget.appState.authRepository,
        ),
      ),
    );
  }

  void _push(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _ws,
      builder: (context, _) {
        final me = _ws.me;
        final isDoctor = me?.isDoctor == true;
        final canUseSoap =
            isDoctor ||
            (me?.isDoctorApplicant == true && me?.doctorStatus == 'pending');
        return DoctorWorkspaceScaffold(
          title: 'Portal Dokter',
          onRefresh: _ws.load,
          actions: [
            if (isDoctor)
              IconButton(
                tooltip: 'Muat ulang',
                onPressed: _ws.loading ? null : _ws.load,
                icon: const Icon(Icons.refresh_rounded),
              ),
            IconButton(
              tooltip: 'Buka Portal Periksa PIN Pasien',
              onPressed: () => _push(
                DoctorHandshakeReviewScreen(appState: widget.appState),
              ),
              icon: const Icon(Icons.qr_code_scanner_rounded),
            ),
          ],
          children: [
            FrostedGlassCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('RUANG PRAKTIK DOKTER', style: AppTypography.eyebrow),
                  const SizedBox(height: 4),
                  Text(
                    me?.displayName ?? 'Dokter BantuSehat',
                    style: AppTypography.titleLarge,
                  ),
                  if (me?.specialty?.isNotEmpty == true)
                    Text(me!.specialty!, style: AppTypography.bodySmall),
                  const SizedBox(height: 12),
                  ButtonInButton(
                    label: 'Periksa PIN Handshake Pasien (/periksa)',
                    onPressed: () => _push(
                      DoctorHandshakeReviewScreen(appState: widget.appState),
                    ),
                  ),
                  if (canUseSoap) ...[
                    const SizedBox(height: 8),
                    ButtonInButton(
                      label: 'Pindai QR dan riwayat SOAP',
                      onPressed: () => _push(
                        DoctorSoapScreen(auth: widget.appState.authRepository!),
                      ),
                    ),
                    const SizedBox(height: 8),
                    ButtonInButton(
                      label: 'Buka SOAP dari tautan pasien',
                      onPressed: _openSharedSoapDialog,
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (_ws.error != null)
              FrostedGlassCard(
                padding: const EdgeInsets.all(14),
                child: Text(
                  _ws.error!,
                  style: AppTypography.bodySmall.copyWith(
                    color: AppColors.triageRed,
                  ),
                ),
              )
            else if (_ws.loading && me == null)
              const Padding(
                padding: EdgeInsets.all(32),
                child: ContentSkeleton(count: 2),
              ),
            if (isDoctor) ...[
              FrostedGlassCard(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('RINGKASAN HARI INI', style: AppTypography.eyebrow),
                    const SizedBox(height: 6),
                    Text(
                      'Permintaan menunggu: ${_count('requested')} · '
                      'Terkonfirmasi: ${_count('confirmed')} · '
                      'Slot terbuka: ${_ws.slots.where((s) => s.bookingStatus == null).length}',
                      style: AppTypography.bodySmall,
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Kelola di menu Permintaan dan Kalender pada navigasi bawah.',
                      style: AppTypography.caption,
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 14),
            ],
            ButtonInButton(
              label: 'Buka komunitas dokter',
              onPressed: () =>
                  _push(CommunityScreen(appState: widget.appState)),
            ),
            if (me != null) ...[
              const SizedBox(height: 14),
              DoctorApplicationCard(
                controller: _apply,
                member: me,
                onLeaveDoctorMode: () =>
                    widget.appState.setDoctorIntent(false),
              ),
            ],
          ],
        );
      },
    );
  }

  int _count(String status) =>
      _ws.appointments.where((a) => a.status == status).length;
}

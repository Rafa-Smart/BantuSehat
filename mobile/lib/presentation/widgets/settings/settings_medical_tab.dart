import 'dart:async';

import 'package:flutter/material.dart';

import '../../../core/di/service_locator.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import '../../controllers/medical_profile_wizard_controller.dart';
import '../../state/healty_app_state.dart';
import '../profile/medical_profile_step_content.dart';
import 'settings_common.dart';

/// Tab "Profil Medis": isi/ubah data klinis dasar lewat wizard bertahap.
class SettingsMedicalTab extends StatefulWidget {
  const SettingsMedicalTab({super.key, required this.appState});

  final HealtyAppState appState;

  @override
  State<SettingsMedicalTab> createState() => _SettingsMedicalTabState();
}

class _SettingsMedicalTabState extends State<SettingsMedicalTab> {
  late final MedicalProfileWizardController _controller;

  @override
  void initState() {
    super.initState();
    _controller = ServiceLocator.medicalProfileWizardController(
      auth: widget.appState.authRepository!,
    );
    unawaited(_controller.loadForEdit());
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  Future<void> _next() async {
    if (!_controller.isLastStep) {
      _controller.next();
      return;
    }
    if (await _controller.finish() && mounted) {
      _controller.restart();
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('Profil medis tersimpan.')));
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: _controller,
      builder: (context, _) {
        if (_controller.loading) {
          return const ContentSkeleton(layout: SkeletonLayout.form, count: 2);
        }
        final meta = MedicalProfileWizardController.stepMeta[_controller.step];
        final last = _controller.isLastStep;
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SettingsSectionHeader(
              'Profil Medis & Identitas Pasien',
              subtitle: 'Data yang belum diisi tetap berstatus “Belum diisi” dan tidak dikarang.',
            ),
            _Progress(step: _controller.step, progress: _controller.progress),
            const SizedBox(height: 12),
            SettingsCard(
              padding: const EdgeInsets.all(18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    meta.title,
                    style: AppTypography.titleMedium.copyWith(
                      fontWeight: FontWeight.w800,
                      color: AppColors.navy800,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    meta.subtitle,
                    style: AppTypography.caption.copyWith(
                      color: AppColors.textMuted,
                    ),
                  ),
                  const SizedBox(height: 18),
                  MedicalProfileStepContent(
                    key: ValueKey(_controller.step),
                    controller: _controller,
                  ),
                  if (_controller.error != null) ...[
                    const SizedBox(height: 12),
                    Text(
                      _controller.error!,
                      style: AppTypography.caption.copyWith(
                        color: AppColors.rose600,
                      ),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                if (_controller.step > 0) ...[
                  OutlinedButton(
                    onPressed: _controller.busy ? null : _controller.back,
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(96, 48),
                    ),
                    child: const Text('Kembali'),
                  ),
                  const SizedBox(width: 10),
                ],
                Expanded(
                  child: FilledButton(
                    key: const Key('settings-medical-next'),
                    onPressed: _controller.busy
                        ? null
                        : () => unawaited(_next()),
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.navy800,
                      foregroundColor: Colors.white,
                      minimumSize: const Size.fromHeight(48),
                    ),
                    child: SkeletonLabel(
                      last ? 'Simpan Profil Medis' : 'Lanjut',
                      busy: _controller.busy,
                    ),
                  ),
                ),
              ],
            ),
          ],
        );
      },
    );
  }
}

class _Progress extends StatelessWidget {
  const _Progress({required this.step, required this.progress});

  final int step;
  final double progress;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          'Langkah ${step + 1} dari ${MedicalProfileWizardController.totalSteps}',
          style: AppTypography.caption.copyWith(
            color: AppColors.navy700,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: LinearProgressIndicator(
            value: progress,
            minHeight: 8,
            backgroundColor: AppColors.sky200,
            color: AppColors.sky600,
          ),
        ),
      ],
    );
  }
}

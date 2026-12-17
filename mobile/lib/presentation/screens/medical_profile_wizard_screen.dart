import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/widgets/brand_mark.dart';
import '../controllers/medical_profile_wizard_controller.dart';
import '../widgets/profile/medical_profile_step_content.dart';
import '../../core/widgets/loading/app_skeleton.dart';

/// Patient medical profile setup shown before the dashboard when required.
class MedicalProfileWizardScreen extends StatefulWidget {
  const MedicalProfileWizardScreen({
    super.key,
    required this.controller,
    required this.onDone,
  });

  final MedicalProfileWizardController controller;
  final VoidCallback onDone;

  @override
  State<MedicalProfileWizardScreen> createState() =>
      _MedicalProfileWizardScreenState();
}

class _MedicalProfileWizardScreenState
    extends State<MedicalProfileWizardScreen> {
  MedicalProfileWizardController get _controller => widget.controller;

  Future<void> _continue() async {
    if (!_controller.isLastStep) {
      _controller.next();
      return;
    }
    if (await _controller.finish() && mounted) widget.onDone();
  }

  Future<void> _skipAll() async {
    await _controller.skipAll();
    if (mounted) widget.onDone();
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: const Color(0xFFF0F6FC),
        body: SafeArea(
          child: ListenableBuilder(
            listenable: _controller,
            builder: (context, _) {
              if (_controller.loading) {
                return const Center(
                  child: ContentSkeleton(layout: SkeletonLayout.form, count: 2),
                );
              }
              return Center(
                child: ConstrainedBox(
                  constraints: const BoxConstraints(maxWidth: 620),
                  child: Column(
                    children: [
                      _header(context),
                      Expanded(
                        child: ListView(
                          key: ValueKey(_controller.step),
                          padding: const EdgeInsets.fromLTRB(16, 12, 16, 24),
                          children: [
                            _stepCard(context),
                            const SizedBox(height: 18),
                            Text(
                              'Anda dapat mengubah data ini nanti di Pengaturan.',
                              textAlign: TextAlign.center,
                              style: Theme.of(context).textTheme.bodySmall
                                  ?.copyWith(color: AppColors.textMuted),
                            ),
                          ],
                        ),
                      ),
                      _actions(context),
                    ],
                  ),
                ),
              );
            },
          ),
        ),
      ),
    );
  }

  Widget _header(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const BrandMark(size: 38),
              const SizedBox(width: 10),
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
                onPressed: _controller.busy
                    ? null
                    : () => unawaited(_skipAll()),
                child: const Text('Lewati'),
              ),
            ],
          ),
          const SizedBox(height: 20),
          Text(
            'Lengkapi profil medis',
            style: Theme.of(context).textTheme.headlineSmall?.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 5),
          Text(
            'Langkah ${_controller.step + 1} dari ${MedicalProfileWizardController.totalSteps}',
            style: Theme.of(context).textTheme.bodySmall
                ?.copyWith(color: AppColors.textMuted),
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(20),
            child: LinearProgressIndicator(
              value: _controller.progress,
              minHeight: 8,
              backgroundColor: AppColors.sky200,
              color: AppColors.sky600,
            ),
          ),
        ],
      ),
    );
  }

  Widget _stepCard(BuildContext context) {
    final meta = MedicalProfileWizardController.stepMeta[_controller.step];
    const icons = [
      Icons.person_outline_rounded,
      Icons.cake_outlined,
      Icons.phone_outlined,
      Icons.contact_emergency_outlined,
      Icons.shield_outlined,
      Icons.monitor_heart_outlined,
      Icons.medication_outlined,
    ];

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(24),
        border: Border.all(color: AppColors.sky200),
        boxShadow: const [
          BoxShadow(
            color: Color(0x120B3654),
            blurRadius: 25,
            offset: Offset(0, 8),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Align(
            alignment: Alignment.centerLeft,
            child: Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: AppColors.sky100,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(icons[_controller.step], color: AppColors.navy800),
            ),
          ),
          const SizedBox(height: 16),
          Text(
            meta.title,
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 7),
          Text(
            meta.subtitle,
            style: Theme.of(context).textTheme.bodyMedium
                ?.copyWith(color: AppColors.textMuted, height: 1.45),
          ),
          const SizedBox(height: 24),
          MedicalProfileStepContent(controller: _controller),
          if (_controller.error != null) ...[
            const SizedBox(height: 16),
            Text(
              _controller.error!,
              style: Theme.of(context).textTheme.bodySmall
                  ?.copyWith(color: AppColors.rose600),
            ),
          ],
        ],
      ),
    );
  }

  Widget _actions(BuildContext context) {
    final last = _controller.isLastStep;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
      decoration: const BoxDecoration(
        color: Colors.white,
        border: Border(top: BorderSide(color: AppColors.sky200)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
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
                  key: const Key('onb-next'),
                  onPressed: _controller.busy
                      ? null
                      : () => unawaited(_continue()),
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.navy800,
                    foregroundColor: Colors.white,
                    minimumSize: const Size.fromHeight(48),
                  ),
                  child: SkeletonLabel(
                    last ? 'Simpan & masuk' : 'Lanjut',
                    busy: _controller.busy,
                  ),
                ),
              ),
            ],
          ),
          if (!last)
            TextButton(
              onPressed: _controller.busy ? null : () => unawaited(_continue()),
              child: const Text('Lewati langkah ini'),
            ),
        ],
      ),
    );
  }
}

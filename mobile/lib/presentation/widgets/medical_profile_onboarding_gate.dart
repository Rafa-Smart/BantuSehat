import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../../core/theme/app_colors.dart';
import '../../core/widgets/loading/app_skeleton.dart';
import '../controllers/medical_profile_wizard_controller.dart';
import '../screens/medical_profile_wizard_screen.dart';
import '../state/healty_app_state.dart';

/// Holds the landing page until the patient's profile requirement is known.
class MedicalProfileOnboardingGate extends StatefulWidget {
  const MedicalProfileOnboardingGate({
    super.key,
    required this.appState,
    required this.child,
  });

  final HealtyAppState appState;
  final Widget child;

  @override
  State<MedicalProfileOnboardingGate> createState() =>
      _MedicalProfileOnboardingGateState();
}

class _MedicalProfileOnboardingGateState
    extends State<MedicalProfileOnboardingGate> {
  MedicalProfileWizardController? _controller;
  bool _checking = false;
  bool _resolvingRole = false;
  bool _ready = false;
  bool _needsWizard = false;

  @override
  void initState() {
    super.initState();
    widget.appState.addListener(_maybeCheck);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _maybeCheck();
    });
  }

  @override
  void dispose() {
    widget.appState.removeListener(_maybeCheck);
    _controller?.dispose();
    super.dispose();
  }

  void _maybeCheck() {
    if (!mounted || _checking || _ready) return;
    // Local/demo auth has no remote member profile to resolve.
    if (!widget.appState.isRoleResolved &&
        (!widget.appState.canLoadRemoteData ||
            widget.appState.activeAccount == null)) {
      setState(() => _ready = true);
      return;
    }
    if (!widget.appState.isRoleResolved) {
      if (!_resolvingRole) {
        _resolvingRole = true;
        unawaited(widget.appState.refreshMemberRole());
      }
      return;
    }
    if (!widget.appState.isPatientRole ||
        widget.appState.authRepository == null) {
      setState(() => _ready = true);
      return;
    }
    _checking = true;
    final controller = ServiceLocator.medicalProfileWizardController(
      auth: widget.appState.authRepository!,
    );
    _controller = controller;
    unawaited(_load(controller));
  }

  Future<void> _load(MedicalProfileWizardController controller) async {
    final needed = await controller.load();
    if (!mounted) return;
    setState(() {
      _needsWizard = needed;
      _ready = true;
      _checking = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (!_ready) {
      return const Scaffold(
        backgroundColor: AppColors.canvasBg,
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: EdgeInsets.all(24),
              child: ContentSkeleton(
                layout: SkeletonLayout.form,
                label: 'Menyiapkan profil medis Anda',
              ),
            ),
          ),
        ),
      );
    }
    if (_needsWizard && _controller != null) {
      return MedicalProfileWizardScreen(
        controller: _controller!,
        onDone: () => setState(() => _needsWizard = false),
      );
    }
    return widget.child;
  }
}

import 'dart:async';

import 'package:flutter/material.dart';

import '../../core/di/service_locator.dart';
import '../controllers/medical_profile_wizard_controller.dart';
import '../screens/medical_profile_wizard_screen.dart';
import '../state/healty_app_state.dart';

/// Setara efek app-shell web: pasien yang `needs_onboarding` diarahkan ke
/// wizard profil medis sekali per sesi aplikasi.
class MedicalProfileOnboardingGate extends StatefulWidget {
  const MedicalProfileOnboardingGate({
    super.key,
    required this.appState,
    required this.child,
  });

  final HealtyAppState appState;
  final Widget child;

  @override
  State<MedicalProfileOnboardingGate> createState() => _MedicalProfileOnboardingGateState();
}

class _MedicalProfileOnboardingGateState extends State<MedicalProfileOnboardingGate> {
  bool _checked = false;

  @override
  void initState() {
    super.initState();
    widget.appState.addListener(_maybeCheck);
    WidgetsBinding.instance.addPostFrameCallback((_) => _maybeCheck());
  }

  @override
  void dispose() {
    widget.appState.removeListener(_maybeCheck);
    super.dispose();
  }

  void _maybeCheck() {
    final state = widget.appState;
    if (_checked || !mounted) return;
    if (!state.isRoleResolved || state.memberRole != 'patient') return;
    final auth = state.authRepository;
    if (auth == null) return;
    _checked = true;
    unawaited(_check(ServiceLocator.medicalProfileWizardController(auth: auth)));
  }

  Future<void> _check(MedicalProfileWizardController controller) async {
    final needed = await controller.load();
    if (!needed || !mounted) {
      controller.dispose();
      return;
    }
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        fullscreenDialog: true,
        builder: (routeContext) => MedicalProfileWizardScreen(
          controller: controller,
          onDone: () => Navigator.of(routeContext).pop(),
        ),
      ),
    );
    controller.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.child;
}

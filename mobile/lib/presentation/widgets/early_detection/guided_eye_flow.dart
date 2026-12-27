import 'package:flutter/material.dart';

import '../../../domain/services/early_detection/guided_steps.dart';
import '../../../domain/services/early_detection/test_guides.dart';
import 'guided_gate.dart';
import 'guided_progress.dart';

/// Alur satu tes per mata/tangan yang dijalankan sistem:
/// panduan → siap kanan → kanan → siap kiri → kiri → hasil.
/// Sama dengan web `guided-eye-test.tsx`.
class GuidedEyeFlow extends StatelessWidget {
  const GuidedEyeFlow({
    super.key,
    required this.test,
    required this.guideId,
    required this.phase,
    required this.onAdvance,
    required this.active,
    required this.result,
    this.introExtra = const [],
    this.startLabel = 'Mulai tes',
  });

  final GuidedTestId test;
  final TestGuideId guideId;
  final GuidedPhase phase;
  final VoidCallback onAdvance;

  /// Layar tes untuk sisi yang sedang berjalan.
  final Widget active;

  /// Layar hasil setelah kedua sisi selesai.
  final Widget result;

  /// Isi tambahan di layar pembuka (mis. kalibrasi layar).
  final List<Widget> introExtra;
  final String startLabel;

  @override
  Widget build(BuildContext context) {
    final body = switch (phase) {
      GuidedPhase.intro => GuidedIntro(
        test: test,
        guideId: guideId,
        onStart: onAdvance,
        startLabel: startLabel,
        extra: introExtra,
      ),
      GuidedPhase.readyRight || GuidedPhase.readyLeft => GuidedGate(
        test: test,
        side: phaseSide(phase) ?? GuidedSide.right,
        onReady: onAdvance,
      ),
      GuidedPhase.done => result,
      _ => active,
    };
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        GuidedProgress(kind: guidedBriefs[test]!.kind, phase: phase),
        const SizedBox(height: 14),
        body,
      ],
    );
  }
}

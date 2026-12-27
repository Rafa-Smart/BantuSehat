import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import 'cognitive_test_card.dart';

/// Empat warna Stroop (label, warna tinta), urutan sama dengan web `STROOP_COLORS`.
const stroopChoices = <(String label, Color color)>[
  ('MERAH', Color(0xFFDC2626)),
  ('HIJAU', Color(0xFF16A34A)),
  ('BIRU', Color(0xFF2563EB)),
  ('KUNING', Color(0xFFCA8A04)),
];

/// Satu butir Stroop: kata berwarna dan empat pilihan warna.
class StroopStage extends StatelessWidget {
  const StroopStage({
    super.key,
    required this.word,
    required this.ink,
    this.chosenIdx,
    this.correctIdx,
    this.onPick,
  });

  final String word;
  final Color? ink;
  final int? chosenIdx;
  final int? correctIdx;
  final void Function(int idx)? onPick;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          constraints: const BoxConstraints(minHeight: 150),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.sky200),
          ),
          child: Text(
            word,
            style: TextStyle(
              fontSize: 44,
              fontWeight: FontWeight.w900,
              letterSpacing: 3,
              color: ink,
            ),
          ),
        ),
        const SizedBox(height: 14),
        Wrap(
          spacing: 10,
          runSpacing: 10,
          alignment: WrapAlignment.center,
          children: [for (var i = 0; i < stroopChoices.length; i++) _choice(i)],
        ),
      ],
    );
  }

  Widget _choice(int i) {
    final picked = chosenIdx == i;
    final tone = answerTone(picked ? i == correctIdx : null);
    return SizedBox(
      width: 140,
      child: OutlinedButton(
        onPressed: onPick == null ? null : () => onPick!(i),
        style: OutlinedButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
          backgroundColor: picked ? tone.fill : Colors.white,
          side: BorderSide(
            color: picked ? tone.border : AppColors.sky200,
            width: picked ? 2.5 : 1.5,
          ),
          disabledForegroundColor: picked ? tone.text : AppColors.navy800,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
          ),
        ),
        child: Text(
          stroopChoices[i].$1,
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
    );
  }
}

import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import '../../../domain/services/cognitive_screening_service.dart';
import 'cognitive_test_card.dart';

/// Kunci simbol–angka (9 simbol).
class SdmtKey extends StatelessWidget {
  const SdmtKey({super.key});

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 9,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: 4,
      crossAxisSpacing: 4,
      childAspectRatio: 0.72,
      children: [
        for (var i = 0; i < sdmtSymbols9.length; i++)
          Container(
            decoration: BoxDecoration(
              color: AppColors.surfaceOff,
              borderRadius: BorderRadius.circular(10),
              border: Border.all(color: AppColors.sky200),
            ),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(sdmtSymbols9[i], style: const TextStyle(fontSize: 16)),
                Text(
                  '${i + 1}',
                  style: AppTypography.caption.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Simbol yang harus dicocokkan dan tombol 1–9.
class SdmtStage extends StatelessWidget {
  const SdmtStage({
    super.key,
    required this.symbol,
    this.pressed,
    this.correct,
    this.onPick,
  });

  final String symbol;
  final int? pressed;
  final bool? correct;
  final void Function(int n)? onPick;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(vertical: 20),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(24),
            border: Border.all(color: AppColors.sky300, width: 1.5),
          ),
          child: Text(
            symbol,
            style: const TextStyle(fontSize: 72, color: AppColors.navy800),
          ),
        ),
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 2.3,
          children: [for (var n = 1; n <= 9; n++) _key(n)],
        ),
      ],
    );
  }

  Widget _key(int n) {
    final picked = pressed == n;
    final tone = answerTone(picked ? correct : null);
    return OutlinedButton(
      onPressed: onPick == null ? null : () => onPick!(n),
      style: OutlinedButton.styleFrom(
        backgroundColor: tone.fill,
        side: BorderSide(color: tone.border, width: picked ? 2.5 : 1.2),
        disabledForegroundColor: tone.text,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
      ),
      child: Text('$n', style: AppTypography.titleLarge),
    );
  }
}

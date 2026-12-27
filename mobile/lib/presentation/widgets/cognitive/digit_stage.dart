import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';
import 'cognitive_test_card.dart';

/// Satu angka besar yang diperlihatkan lalu hilang.
class DigitShowStage extends StatelessWidget {
  const DigitShowStage({super.key, required this.digit});

  final String digit;

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 170,
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: AppColors.navy800,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Text(
        digit,
        style: const TextStyle(
          fontSize: 80,
          fontWeight: FontWeight.w900,
          color: Colors.white,
        ),
      ),
    );
  }
}

/// Layar ketik jawaban angka: kotak isian dan tombol 0–9.
class DigitPadStage extends StatelessWidget {
  const DigitPadStage({
    super.key,
    required this.value,
    this.onDigit,
    this.onBackspace,
    this.onSubmit,
    this.correct,
  });

  final String value;
  final void Function(String digit)? onDigit;
  final VoidCallback? onBackspace;
  final VoidCallback? onSubmit;

  /// Hasil jawaban pada putar ulang.
  final bool? correct;

  @override
  Widget build(BuildContext context) {
    final tone = answerTone(correct);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 16),
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: correct == null ? AppColors.surfaceOff : tone.fill,
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: correct == null ? AppColors.sky300 : tone.border,
              width: 2,
            ),
          ),
          child: Text(
            value.isEmpty ? 'Ketuk angka di bawah...' : value,
            style: AppTypography.headlineMedium.copyWith(
              letterSpacing: 6,
              color: value.isEmpty ? AppColors.textMuted : AppColors.navy800,
            ),
          ),
        ),
        const SizedBox(height: 12),
        GridView.count(
          crossAxisCount: 3,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          mainAxisSpacing: 8,
          crossAxisSpacing: 8,
          childAspectRatio: 2.2,
          children: [
            for (final d in ['1', '2', '3', '4', '5', '6', '7', '8', '9'])
              OutlinedButton(
                onPressed: onDigit == null ? null : () => onDigit!(d),
                child: Text(d, style: AppTypography.titleLarge),
              ),
            OutlinedButton(
              onPressed: onBackspace == null || value.isEmpty
                  ? null
                  : onBackspace,
              child: const Icon(Icons.backspace_outlined, size: 18),
            ),
            OutlinedButton(
              onPressed: onDigit == null ? null : () => onDigit!('0'),
              child: Text('0', style: AppTypography.titleLarge),
            ),
            FilledButton(
              onPressed: onSubmit == null || value.isEmpty ? null : onSubmit,
              child: const Text('Kirim'),
            ),
          ],
        ),
      ],
    );
  }
}

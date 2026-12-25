import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';

/// Indikator halaman: pil aktif memanjang, warna mengikuti design kit.
class OnboardingProgress extends StatelessWidget {
  final int count;
  final int current;
  final ValueChanged<int> onSelect;

  const OnboardingProgress({
    super.key,
    required this.count,
    required this.current,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    final still = MediaQuery.disableAnimationsOf(context);
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: List.generate(count, (i) {
        final active = i == current;
        return Semantics(
          button: true,
          selected: active,
          label: 'Slide ${i + 1} dari $count',
          child: GestureDetector(
            behavior: HitTestBehavior.opaque,
            onTap: () => onSelect(i),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 8),
              child: AnimatedContainer(
                duration: still
                    ? Duration.zero
                    : const Duration(milliseconds: 220),
                width: active ? 26 : 8,
                height: 8,
                decoration: BoxDecoration(
                  color: active ? AppColors.navy800 : AppColors.sky300,
                  borderRadius: BorderRadius.circular(99),
                ),
              ),
            ),
          ),
        );
      }),
    );
  }
}

/// Tombol utama "Lanjut" / "Mulai & Masuk Sekarang".
class OnboardingPrimaryButton extends StatelessWidget {
  final bool isLast;
  final VoidCallback onPressed;

  const OnboardingPrimaryButton({
    super.key,
    required this.isLast,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) => ElevatedButton.icon(
    onPressed: onPressed,
    style: ElevatedButton.styleFrom(
      backgroundColor: AppColors.navy800,
      foregroundColor: Colors.white,
      padding: const EdgeInsets.symmetric(vertical: 15),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
    ),
    icon: Icon(
      isLast ? Icons.login_rounded : Icons.arrow_forward_rounded,
      size: 20,
    ),
    label: Text(
      isLast ? 'Mulai & Masuk Sekarang' : 'Lanjut',
      style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
    ),
  );
}

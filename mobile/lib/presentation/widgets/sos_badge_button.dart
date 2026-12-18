import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Tombol SOS berbentuk lingkaran merah dengan tanda "!". Dipakai di header
/// beranda dan semua halaman lain agar tampilannya seragam.
class SosBadgeButton extends StatelessWidget {
  const SosBadgeButton({super.key, required this.onPressed, this.size = 40});

  final VoidCallback onPressed;

  /// Diameter lingkaran. Header beranda memakai ukuran yang sejajar dengan ikon profil.
  final double size;

  @override
  Widget build(BuildContext context) => Semantics(
    button: true,
    label: 'SOS darurat',
    child: Tooltip(
      message: 'SOS darurat',
      child: Material(
        color: AppColors.triageRed,
        shape: const CircleBorder(),
        child: InkWell(
          customBorder: const CircleBorder(),
          onTap: onPressed,
          child: SizedBox.square(
            dimension: size,
            child: Center(
              child: Text(
                '!',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: size * 0.5,
                  fontWeight: FontWeight.w900,
                  height: 1,
                ),
              ),
            ),
          ),
        ),
      ),
    ),
  );
}

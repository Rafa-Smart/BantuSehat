import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';

/// Tombol SOS berbentuk lingkaran merah dengan tanda "!". Dipakai di header
/// beranda dan semua halaman lain agar tampilannya seragam.
class SosBadgeButton extends StatelessWidget {
  const SosBadgeButton({super.key, required this.onPressed});

  final VoidCallback onPressed;

  static const double _size = 40;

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
          child: const SizedBox.square(
            dimension: _size,
            child: Center(
              child: Text(
                '!',
                style: TextStyle(
                  color: Colors.white,
                  fontSize: 22,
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

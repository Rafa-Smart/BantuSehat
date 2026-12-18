import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';

/// Pemberitahuan untuk pelamar yang belum terverifikasi sebagai dokter.
class DoctorOnlyNotice extends StatelessWidget {
  const DoctorOnlyNotice({super.key});

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Text(
        'Menu ini tersedia setelah akun dokter Anda terverifikasi. Cek status di Portal Dokter.',
        style: AppTypography.bodySmall,
      ),
    );
  }
}

import 'package:flutter/material.dart';

import '../../../core/theme/app_typography.dart';
import '../../../core/widgets/frosted_glass_card.dart';

/// Pesan kosong seragam untuk setiap daftar di panel admin.
class AdminEmptyCard extends StatelessWidget {
  final String message;

  const AdminEmptyCard(this.message, {super.key});

  @override
  Widget build(BuildContext context) => SizedBox(
    width: double.infinity,
    child: FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Text(message, style: AppTypography.bodySmall),
    ),
  );
}

/// Kartu item di daftar admin: judul, subjudul, lalu baris aksi.
class AdminItemCard extends StatelessWidget {
  final Widget child;
  final double bottomSpacing;

  const AdminItemCard({
    super.key,
    required this.child,
    this.bottomSpacing = 10,
  });

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.only(bottom: bottomSpacing),
    child: SizedBox(
      width: double.infinity,
      child: FrostedGlassCard(padding: const EdgeInsets.all(14), child: child),
    ),
  );
}

/// Judul bagian dengan jumlah, misalnya "Laporan Postingan (3)".
class AdminSectionTitle extends StatelessWidget {
  final String title;

  const AdminSectionTitle(this.title, {super.key});

  @override
  Widget build(BuildContext context) =>
      Text(title, style: AppTypography.titleMedium);
}

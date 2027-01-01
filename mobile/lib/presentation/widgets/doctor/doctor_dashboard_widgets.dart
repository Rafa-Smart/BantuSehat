import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/bino_mascot.dart';
import '../../../core/theme/app_typography.dart';

/// Kartu sambutan portal dokter: inisial, nama, spesialisasi, dan status praktik.
class DoctorHeroCard extends StatelessWidget {
  const DoctorHeroCard({
    super.key,
    required this.name,
    this.specialty,
    this.verified = false,
  });

  final String name;
  final String? specialty;
  final bool verified;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.navy800,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  verified ? 'DOKTER TERVERIFIKASI' : 'RUANG PRAKTIK DOKTER',
                  style: AppTypography.eyebrow.copyWith(
                    color: AppColors.sky200,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  name,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: AppTypography.titleLarge.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                if (specialty?.isNotEmpty == true)
                  Text(
                    specialty!,
                    style: AppTypography.bodySmall.copyWith(
                      color: AppColors.sky100,
                    ),
                  ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const BinoMascot(
            pose: BinoPose.doctor,
            height: 84,
            semanticLabel: 'Bino, maskot BantuSehat',
          ),
        ],
      ),
    );
  }
}

/// Empat angka ringkasan praktik dalam grid 2 kolom.
class DoctorStatGrid extends StatelessWidget {
  const DoctorStatGrid({
    super.key,
    required this.requested,
    required this.confirmed,
    required this.openSlots,
    required this.completed,
  });

  final int requested;
  final int confirmed;
  final int openSlots;
  final int completed;

  @override
  Widget build(BuildContext context) {
    Widget row(_StatTile a, _StatTile b) => Row(
      children: [
        Expanded(child: a),
        const SizedBox(width: 10),
        Expanded(child: b),
      ],
    );
    return Column(
      children: [
        row(
          _StatTile('Menunggu', requested),
          _StatTile('Terkonfirmasi', confirmed),
        ),
        const SizedBox(height: 10),
        row(
          _StatTile('Slot terbuka', openSlots),
          _StatTile('Selesai', completed),
        ),
      ],
    );
  }
}

class _StatTile extends StatelessWidget {
  const _StatTile(this.label, this.value);

  final String label;
  final int value;

  @override
  Widget build(BuildContext context) {
    return Container(
      clipBehavior: Clip.antiAlias,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.sky200),
      ),
      child: IntrinsicHeight(
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const SizedBox(
              width: 4,
              child: ColoredBox(color: AppColors.sky600),
            ),
            Expanded(
              child: Padding(
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '$value',
                      style: AppTypography.titleLarge.copyWith(
                        fontSize: 24,
                        fontWeight: FontWeight.w800,
                        color: AppColors.navy800,
                        height: 1.1,
                      ),
                    ),
                    Text(
                      label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTypography.caption.copyWith(
                        color: AppColors.textMuted,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Baris alat dokter: ikon, judul, keterangan, dan panah.
class DoctorToolTile extends StatelessWidget {
  const DoctorToolTile({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: onTap,
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.sky200),
            ),
            child: Row(
              children: [
                Container(
                  width: 42,
                  height: 42,
                  decoration: BoxDecoration(
                    color: AppColors.sky100,
                    borderRadius: BorderRadius.circular(14),
                  ),
                  child: Icon(icon, color: AppColors.navy800, size: 22),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        title,
                        style: AppTypography.bodySmall.copyWith(
                          fontWeight: FontWeight.w700,
                          color: AppColors.navy800,
                        ),
                      ),
                      Text(
                        subtitle,
                        style: AppTypography.caption.copyWith(
                          color: AppColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                const Icon(
                  Icons.chevron_right_rounded,
                  color: AppColors.textMuted,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

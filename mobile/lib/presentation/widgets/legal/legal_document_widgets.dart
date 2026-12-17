import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

/// Judul + isi satu seksi dokumen legal (setara `<section>` di web).
class LegalSection extends StatelessWidget {
  final String title;
  final List<Widget> children;

  const LegalSection({super.key, required this.title, required this.children});

  @override
  Widget build(BuildContext context) {
    return Semantics(
      container: true,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Semantics(
            header: true,
            child: Text(
              title,
              style: AppTypography.titleLarge.copyWith(
                color: AppColors.navy800,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 10),
          ...children,
        ],
      ),
    );
  }
}

class LegalParagraph extends StatelessWidget {
  final String text;
  final Color? color;

  const LegalParagraph(this.text, {super.key, this.color});

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Text(
        text,
        style: AppTypography.bodyMedium.copyWith(
          color: color ?? AppColors.textBody,
          height: 1.5,
        ),
      ),
    );
  }
}

/// Daftar berpoin dengan ikon centang atau pesan tebal.
class LegalBulletList extends StatelessWidget {
  final List<String> items;
  final IconData icon;
  final Color iconColor;

  const LegalBulletList({
    super.key,
    required this.items,
    this.icon = Icons.circle,
    this.iconColor = AppColors.sky600,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        for (final item in items)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Padding(
                  padding: const EdgeInsets.only(top: 2),
                  child: Icon(icon, size: 16, color: iconColor),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Text(
                    item,
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.textBody,
                      height: 1.45,
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    );
  }
}

/// Kartu informasi dengan judul dan aksen warna (setara `FrostedGlassCard` di web).
class LegalInfoCard extends StatelessWidget {
  final String title;
  final String body;
  final IconData icon;
  final Color accent;

  const LegalInfoCard({
    super.key,
    required this.title,
    required this.body,
    required this.icon,
    this.accent = AppColors.sky600,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border(left: BorderSide(color: accent, width: 4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, size: 18, color: accent),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: AppTypography.bodyMedium.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            body,
            style: AppTypography.caption.copyWith(
              color: AppColors.textMuted,
              height: 1.5,
            ),
          ),
        ],
      ),
    );
  }
}

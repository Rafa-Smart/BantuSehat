import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../domain/entities/guide_content.dart';
import '../widgets/healty_app_bar.dart';

/// Halaman Panduan setara web (`/panduan`). Teks dan urutan judul diambil dari [guideSections].
class GuideScreen extends StatelessWidget {
  const GuideScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: Text(guideTitle, style: AppTypography.titleLarge),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
        children: [
          Text(guideEyebrow.toUpperCase(), style: AppTypography.eyebrow),
          const SizedBox(height: 6),
          Text(guideIntro, style: AppTypography.bodySmall),
          const SizedBox(height: 16),
          for (final section in guideSections) ...[
            _SectionView(section: section),
            const SizedBox(height: 18),
          ],
        ],
      ),
    );
  }
}

class _SectionView extends StatelessWidget {
  const _SectionView({required this.section});

  final GuideSection section;

  @override
  Widget build(BuildContext context) {
    final isEmergency = section.title == 'Darurat Medis?';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        if (section.eyebrow != null) ...[
          Text(section.eyebrow!.toUpperCase(), style: AppTypography.eyebrow),
          const SizedBox(height: 4),
        ],
        Text(section.title, style: AppTypography.titleLarge),
        if (section.intro != null) ...[
          const SizedBox(height: 6),
          Text(section.intro!, style: AppTypography.bodySmall),
        ],
        const SizedBox(height: 10),
        for (final item in section.items) ...[
          _ItemCard(item: item),
          const SizedBox(height: 10),
        ],
        if (isEmergency) const _EmergencyCall(),
      ],
    );
  }
}

class _ItemCard extends StatelessWidget {
  const _ItemCard({required this.item});

  final GuideItem item;

  @override
  Widget build(BuildContext context) {
    return FrostedGlassCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (item.tag != null) ...[
            Text(item.tag!, style: AppTypography.caption),
            const SizedBox(height: 2),
          ],
          Text(item.title, style: AppTypography.titleMedium),
          const SizedBox(height: 6),
          Text(item.body, style: AppTypography.bodySmall),
          if (item.calloutLabel != null && item.calloutText != null) ...[
            const SizedBox(height: 8),
            Text(
              '${item.calloutLabel!} ${item.calloutText!}',
              style: AppTypography.bodySmall,
            ),
          ],
        ],
      ),
    );
  }
}

class _EmergencyCall extends StatelessWidget {
  const _EmergencyCall();

  @override
  Widget build(BuildContext context) {
    return FilledButton.icon(
      style: FilledButton.styleFrom(backgroundColor: AppColors.triageRed),
      onPressed: () => launchUrl(Uri.parse('tel:119')),
      icon: const Icon(Icons.call_rounded),
      label: const Text('Panggil 119 Sekarang'),
    );
  }
}

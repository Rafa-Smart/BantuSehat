import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/theme/app_typography.dart';

class EvidenceSection extends StatelessWidget {
  const EvidenceSection({super.key, required this.title, required this.text});

  final String title;
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: AppTypography.titleMedium),
        const SizedBox(height: 4),
        Text(text, style: AppTypography.bodyMedium),
      ],
    ),
  );
}

class EvidenceSourceTile extends StatelessWidget {
  const EvidenceSourceTile({
    super.key,
    required this.title,
    required this.summary,
    required this.href,
    this.type,
  });

  final String title;
  final String summary;
  final String href;
  final String? type;

  @override
  Widget build(BuildContext context) => ListTile(
    contentPadding: EdgeInsets.zero,
    title: Text(title, style: AppTypography.titleMedium),
    subtitle: Padding(
      padding: const EdgeInsets.only(top: 4, bottom: 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (type case final label?) Text(label, style: AppTypography.caption),
          Text(summary, style: AppTypography.bodyMedium),
        ],
      ),
    ),
    trailing: const Icon(Icons.open_in_new_rounded, size: 18),
    onTap: () => _openSource(context),
  );

  Future<void> _openSource(BuildContext context) async {
    final uri = Uri.tryParse(href);
    try {
      if (uri != null &&
          uri.isScheme('https') &&
          uri.hasAuthority &&
          await launchUrl(uri, mode: LaunchMode.externalApplication)) {
        return;
      }
    } catch (_) {
      // A browser may be unavailable on this device.
    }
    if (context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tautan sumber belum bisa dibuka.')),
      );
    }
  }
}

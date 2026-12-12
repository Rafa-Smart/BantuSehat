import 'package:flutter/material.dart';

/// Menampilkan faktor profil yang benar-benar dipertimbangkan dalam hasil scan.
class ScanProfileFlagsNote extends StatelessWidget {
  const ScanProfileFlagsNote({super.key, required this.flags});

  final List<String> flags;

  @override
  Widget build(BuildContext context) {
    if (flags.isEmpty) return const SizedBox.shrink();
    final theme = Theme.of(context);
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: theme.cardColor,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: theme.dividerColor),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Faktor profil yang dipertimbangkan',
            style: theme.textTheme.titleSmall,
          ),
          const SizedBox(height: 6),
          for (final flag in flags)
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Text('• $flag', style: theme.textTheme.bodySmall),
            ),
        ],
      ),
    );
  }
}

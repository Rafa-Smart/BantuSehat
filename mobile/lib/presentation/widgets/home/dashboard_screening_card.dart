import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

class DashboardScreeningCard extends StatelessWidget {
  const DashboardScreeningCard({super.key, required this.onStart});

  final VoidCallback onStart;

  @override
  Widget build(BuildContext context) => DecoratedBox(
    decoration: BoxDecoration(
      color: AppColors.sky100,
      borderRadius: BorderRadius.circular(16),
      border: Border.all(color: AppColors.surfaceLine),
    ),
    child: Padding(
      padding: const EdgeInsets.all(16),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('Skrining kesehatan', style: AppTypography.titleMedium),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: onStart,
                  child: const Text('Mulai skrining'),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          ExcludeSemantics(
            child: Image.asset(
              'assets/dashboard-clone/c578557c.webp',
              width: 76,
              height: 92,
              fit: BoxFit.contain,
              cacheWidth: (92 * MediaQuery.devicePixelRatioOf(context)).round(),
            ),
          ),
        ],
      ),
    ),
  );
}

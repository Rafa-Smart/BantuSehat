import 'package:flutter/material.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_typography.dart';

class CatalogGroup extends StatelessWidget {
  const CatalogGroup({
    super.key,
    required this.title,
    required this.modules,
    this.itemLabel = 'topik',
  });

  final String title;
  final List<Widget> modules;
  final String itemLabel;

  @override
  Widget build(BuildContext context) => Column(
    crossAxisAlignment: CrossAxisAlignment.stretch,
    children: [
      Semantics(
        header: true,
        child: Row(
          children: [
            Expanded(
              child: Text(
                title,
                style: AppTypography.titleMedium.copyWith(fontSize: 20),
              ),
            ),
            const SizedBox(width: 12),
            Text(
              '${modules.length} $itemLabel',
              style: AppTypography.caption.copyWith(fontSize: 14),
            ),
          ],
        ),
      ),
      const SizedBox(height: 7),
      const Divider(color: AppColors.surfaceLine),
      const SizedBox(height: 9),
      for (var index = 0; index < modules.length; index++) ...[
        if (index > 0) const SizedBox(height: 12),
        modules[index],
      ],
    ],
  );
}

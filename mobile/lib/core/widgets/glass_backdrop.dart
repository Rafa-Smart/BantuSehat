import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

class GlassBackdrop extends StatelessWidget {
  const GlassBackdrop({super.key, required this.child});

  final Widget child;

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: MediaQuery.highContrastOf(context)
        ? AppColors.surfacePure
        : AppColors.canvasBg,
    child: child,
  );
}

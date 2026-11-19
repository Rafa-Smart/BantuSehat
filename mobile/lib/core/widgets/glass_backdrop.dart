import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

class GlassBackdrop extends StatelessWidget {
  final Widget child;
  const GlassBackdrop({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    if (MediaQuery.highContrastOf(context)) {
      return ColoredBox(color: AppColors.canvasBg, child: child);
    }

    return DecoratedBox(
      decoration: const BoxDecoration(color: AppColors.canvasBg),
      child: DecoratedBox(
        decoration: const BoxDecoration(
          gradient: RadialGradient(
            center: Alignment(1.1, -0.8),
            radius: 1.1,
            colors: [Color(0xFFDDF3F0), Color(0x00FFFFFF)],
          ),
        ),
        child: DecoratedBox(
          decoration: const BoxDecoration(
            gradient: RadialGradient(
              center: Alignment(-1.2, 0.5),
              radius: 0.9,
              colors: [Color(0xFFEAF1FA), Color(0x00FFFFFF)],
            ),
          ),
          child: child,
        ),
      ),
    );
  }
}

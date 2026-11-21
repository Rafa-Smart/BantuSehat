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
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topCenter,
          end: Alignment.bottomCenter,
          colors: [Color(0xFFF4F8FB), Color(0xFFE9F2F6), Color(0xFFE3EDF4)],
          stops: [0, 0.46, 1],
        ),
      ),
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

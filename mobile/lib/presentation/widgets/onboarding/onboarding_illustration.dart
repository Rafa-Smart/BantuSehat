import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';

import '../../../core/theme/app_colors.dart';
import '../../../core/widgets/loading/app_skeleton.dart';
import 'onboarding_slide_data.dart';

/// Panggung ilustrasi: Lottie memenuhi panggung (besar, rasio asli terjaga
/// lewat [BoxFit.contain]) di atas latar sky design kit.
class OnboardingIllustration extends StatelessWidget {
  final OnboardingSlideData slide;
  final bool enableLottie;
  final bool highContrast;

  const OnboardingIllustration({
    super.key,
    required this.slide,
    required this.enableLottie,
    required this.highContrast,
  });

  /// Tinggi panggung ikut tinggi layar, dibatasi agar tetap proporsional.
  static double stageHeightFor(double screenHeight) =>
      (screenHeight * .4).clamp(230.0, 340.0);

  @override
  Widget build(BuildContext context) {
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final height = stageHeightFor(MediaQuery.sizeOf(context).height);
    return Semantics(
      label: 'Ilustrasi: ${slide.title}',
      image: true,
      child: SizedBox(
        height: height,
        child: DecoratedBox(
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(32),
            color: highContrast ? Colors.white : null,
            gradient: highContrast
                ? null
                : const LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      AppColors.sky200,
                      AppColors.sky100,
                      AppColors.surfacePure,
                    ],
                  ),
            border: Border.all(
              color: highContrast ? AppColors.textMain : AppColors.sky200,
              width: highContrast ? 1.5 : 1,
            ),
          ),
          child: ClipRRect(
            borderRadius: BorderRadius.circular(31),
            child: enableLottie
                ? Padding(
                    padding: const EdgeInsets.all(10),
                    child: _LottieStage(
                      asset: 'assets/lottie/introduction/${slide.lottieAsset}',
                      animate: !reduceMotion,
                    ),
                  )
                : const SizedBox.expand(),
          ),
        ),
      ),
    );
  }
}

class _LottieStage extends StatelessWidget {
  final String asset;
  final bool animate;

  const _LottieStage({required this.asset, required this.animate});

  @override
  Widget build(BuildContext context) => Lottie.asset(
    asset,
    repeat: animate,
    animate: animate,
    backgroundLoading: true,
    fit: BoxFit.contain,
    alignment: Alignment.center,
    frameBuilder: (_, child, composition) => composition != null
        ? child
        : const Center(
            child: SkeletonBlock(width: 120, height: 90, radius: 18),
          ),
    errorBuilder: (_, error, stackTrace) => const SizedBox.shrink(),
  );
}

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/brand_mark.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../widgets/onboarding/onboarding_footer.dart';
import '../widgets/onboarding/onboarding_illustration.dart';
import '../widgets/onboarding/onboarding_slide_card.dart';
import '../widgets/onboarding/onboarding_slide_data.dart';

class OnboardingScreen extends StatefulWidget {
  final VoidCallback onFinished;
  final VoidCallback? onEmergency;
  final bool enableLottie;

  const OnboardingScreen({
    super.key,
    required this.onFinished,
    this.onEmergency,
    this.enableLottie = true,
  });

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  static const _slideDuration = Duration(milliseconds: 320);

  final PageController _pageController = PageController();
  int _currentIndex = 0;

  @override
  void dispose() {
    _pageController.dispose();
    super.dispose();
  }

  void _previous() {
    HapticFeedback.selectionClick();
    if (_currentIndex > 0) {
      _pageController.previousPage(
        duration: _slideDuration,
        curve: Curves.easeOutCubic,
      );
    }
  }

  void _goTo(int index) {
    HapticFeedback.selectionClick();
    _pageController.animateToPage(
      index,
      duration: _slideDuration,
      curve: Curves.easeOutCubic,
    );
  }

  void _nextOrFinish() {
    HapticFeedback.selectionClick();
    if (_currentIndex < onboardingSlides.length - 1) {
      _pageController.nextPage(
        duration: _slideDuration,
        curve: Curves.easeOutCubic,
      );
    } else {
      widget.onFinished();
    }
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final isLast = _currentIndex == onboardingSlides.length - 1;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: GlassBackdrop(
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Column(
                children: [
                  _TopBar(onSkip: widget.onFinished),
                  Expanded(
                    child: PageView.builder(
                      controller: _pageController,
                      itemCount: onboardingSlides.length,
                      onPageChanged: (index) =>
                          setState(() => _currentIndex = index),
                      itemBuilder: (context, index) {
                        final slide = onboardingSlides[index];
                        return SingleChildScrollView(
                          padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
                          child: Column(
                            children: [
                              OnboardingIllustration(
                                slide: slide,
                                enableLottie: widget.enableLottie,
                                highContrast: highContrast,
                              ),
                              const SizedBox(height: 14),
                              OnboardingSlideCard(
                                slide: slide,
                                highContrast: highContrast,
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),
                  Padding(
                    padding: const EdgeInsets.fromLTRB(22, 4, 22, 18),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        OnboardingProgress(
                          count: onboardingSlides.length,
                          current: _currentIndex,
                          onSelect: _goTo,
                        ),
                        const SizedBox(height: 8),
                        if (_currentIndex > 0) ...[
                          TextButton.icon(
                            onPressed: _previous,
                            icon: const Icon(
                              Icons.arrow_back_rounded,
                              size: 18,
                            ),
                            label: const Text('Sebelumnya'),
                          ),
                          const SizedBox(height: 4),
                        ],
                        OnboardingPrimaryButton(
                          isLast: isLast,
                          onPressed: _nextOrFinish,
                        ),
                        if (widget.onEmergency != null) ...[
                          const SizedBox(height: 8),
                          TextButton(
                            onPressed: widget.onEmergency,
                            child: const Text(
                              'Darurat Medis? Akses SOS 119 Tanpa Login',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                color: AppColors.rose600,
                                fontWeight: FontWeight.bold,
                                fontSize: 12.5,
                              ),
                            ),
                          ),
                        ],
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _TopBar extends StatelessWidget {
  final VoidCallback onSkip;
  const _TopBar({required this.onSkip});

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 12, 12, 4),
    child: Row(
      children: [
        const BrandMark(size: 36),
        const SizedBox(width: 10),
        Expanded(
          child: Text(
            'BantuSehat',
            overflow: TextOverflow.ellipsis,
            style: AppTypography.titleMedium.copyWith(
              color: AppColors.navy800,
              fontWeight: FontWeight.w800,
            ),
          ),
        ),
        TextButton(
          onPressed: onSkip,
          child: Text(
            'Lewati',
            style: AppTypography.bodySmall.copyWith(
              color: AppColors.navy700,
              fontWeight: FontWeight.bold,
            ),
          ),
        ),
      ],
    ),
  );
}

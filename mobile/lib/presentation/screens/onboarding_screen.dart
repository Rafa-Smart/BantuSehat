import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lottie/lottie.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/bino_mascot.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';
import '../../core/widgets/loading/app_skeleton.dart';

class _OnboardingSlideData {
  final String eyebrow;
  final String title;
  final String description;
  final BinoPose pose;
  final Color accentBg;
  final Color accentColor;
  final String lottieAsset;

  const _OnboardingSlideData({
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.pose,
    required this.accentBg,
    required this.accentColor,
    required this.lottieAsset,
  });
}

const _slides = <_OnboardingSlideData>[
  _OnboardingSlideData(
    eyebrow: '01 / KENALAN DENGAN BINO',
    title: 'Halo, aku Bino!',
    description: 'Teman untuk memahami langkah kesehatan berikutnya.',
    pose: BinoPose.waving,
    accentBg: Color(0xFFE0F2FE),
    accentColor: AppColors.sky600,
    lottieAsset: 'health_welcome.json',
  ),
  _OnboardingSlideData(
    eyebrow: '02 / TRIASE & SKRINING',
    title: 'Ceritakan Keluhanmu',
    description: 'Ceritakan gejala atau mulai skrining mandiri.',
    pose: BinoPose.doctor,
    accentBg: Color(0xFFE0F2FE),
    accentColor: AppColors.sky600,
    lottieAsset: 'doctor_patient.json',
  ),
  _OnboardingSlideData(
    eyebrow: '03 / PINDAI & DETAK JANTUNG',
    title: 'Pindai Lebih Cerdas',
    description: 'Bawa hasil pemeriksaan ke satu tempat.',
    pose: BinoPose.lab,
    accentBg: Color(0xFFFFE4E6),
    accentColor: AppColors.rose600,
    lottieAsset: 'document_scan.json',
  ),
  _OnboardingSlideData(
    eyebrow: '04 / FASKES, RME & DARURAT',
    title: 'Siap Saat Dibutuhkan',
    description: 'Cari bantuan dan siapkan ringkasan untuk dokter.',
    pose: BinoPose.firstAid,
    accentBg: Color(0xFFFEF3C7),
    accentColor: Color(0xFFB45309),
    lottieAsset: 'emergency_ambulance.json',
  ),
  _OnboardingSlideData(
    eyebrow: '05 / PRIVASI & BATASAN MEDIS',
    title: 'Aman & Terkendali',
    description: 'Kamu mengatur data. Dokter tetap jadi andalan.',
    pose: BinoPose.checklist,
    accentBg: Color(0xFFE0E7FF),
    accentColor: Color(0xFF3730A3),
    lottieAsset: 'privacy_security.json',
  ),
];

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
        duration: const Duration(milliseconds: 320),
        curve: Curves.easeOutCubic,
      );
    }
  }

  void _goTo(int index) {
    HapticFeedback.selectionClick();
    _pageController.animateToPage(
      index,
      duration: const Duration(milliseconds: 320),
      curve: Curves.easeOutCubic,
    );
  }

  void _nextOrFinish() {
    HapticFeedback.selectionClick();
    if (_currentIndex < _slides.length - 1) {
      _pageController.nextPage(
        duration: const Duration(milliseconds: 320),
        curve: Curves.easeOutCubic,
      );
    } else {
      widget.onFinished();
    }
  }

  @override
  Widget build(BuildContext context) {
    final highContrast = MediaQuery.highContrastOf(context);
    final disableAnimations = MediaQuery.disableAnimationsOf(context);
    final isLast = _currentIndex == _slides.length - 1;

    return Scaffold(
      backgroundColor: Colors.transparent,
      body: GlassBackdrop(
        child: SafeArea(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 560),
              child: Column(
                children: [
                  // Top bar: Brand + Skip
                  Padding(
                    padding: const EdgeInsets.fromLTRB(20, 12, 16, 4),
                    child: Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Row(
                            children: [
                              Container(
                                width: 32,
                                height: 32,
                                decoration: BoxDecoration(
                                  color: AppColors.navy800,
                                  borderRadius: BorderRadius.circular(10),
                                ),
                                child: const Icon(
                                  Icons.health_and_safety_rounded,
                                  color: Colors.white,
                                  size: 18,
                                ),
                              ),
                              const SizedBox(width: 8),
                              Flexible(
                                child: Text(
                                  'BantuSehat',
                                  overflow: TextOverflow.ellipsis,
                                  style: AppTypography.titleMedium.copyWith(
                                    color: AppColors.navy800,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        TextButton(
                          onPressed: widget.onFinished,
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
                  ),

                  // Swipeable Bino Slides
                  Expanded(
                    child: PageView.builder(
                      controller: _pageController,
                      itemCount: _slides.length,
                      onPageChanged: (index) {
                        setState(() => _currentIndex = index);
                      },
                      itemBuilder: (context, index) {
                        final slide = _slides[index];
                        return SingleChildScrollView(
                          padding: const EdgeInsets.fromLTRB(22, 8, 22, 12),
                          child: Column(
                            children: [
                              _OnboardingIllustration(
                                slide: slide,
                                enableLottie: widget.enableLottie,
                                highContrast: highContrast,
                              ),
                              const SizedBox(height: 12),
                              FrostedGlassCard(
                                radius: 26,
                                padding: const EdgeInsets.all(22),
                                enableDoubleBezel: !highContrast,
                                backgroundColor: highContrast
                                    ? Colors.white
                                    : Colors.white.withValues(alpha: 0.92),
                                borderColor: highContrast
                                    ? AppColors.textMain
                                    : AppColors.sky200,
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.symmetric(
                                        horizontal: 10,
                                        vertical: 5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: slide.accentBg,
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      child: Text(
                                        slide.eyebrow,
                                        style: AppTypography.eyebrow.copyWith(
                                          color: slide.accentColor,
                                          fontWeight: FontWeight.w800,
                                          fontSize: 10.5,
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 12),
                                    Text(
                                      slide.title,
                                      style: AppTypography.displayLarge
                                          .copyWith(
                                            fontSize: 26,
                                            color: AppColors.navy800,
                                            fontWeight: FontWeight.w800,
                                            height: 1.15,
                                          ),
                                    ),
                                    const SizedBox(height: 8),
                                    Text(
                                      slide.description,
                                      style: AppTypography.bodyMedium.copyWith(
                                        color: AppColors.textMuted,
                                        height: 1.5,
                                      ),
                                    ),
                                    const SizedBox(height: 14),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                  ),

                  // Progress Pills + Bottom CTA + Emergency SOS
                  Padding(
                    padding: const EdgeInsets.fromLTRB(22, 8, 22, 20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: List.generate(_slides.length, (i) {
                            final active = i == _currentIndex;
                            return GestureDetector(
                              onTap: () => _goTo(i),
                              child: AnimatedContainer(
                                duration: disableAnimations
                                    ? Duration.zero
                                    : const Duration(milliseconds: 220),
                                margin: const EdgeInsets.symmetric(
                                  horizontal: 4,
                                ),
                                width: active ? 26 : 8,
                                height: 8,
                                decoration: BoxDecoration(
                                  color: active
                                      ? AppColors.navy800
                                      : AppColors.sky300,
                                  borderRadius: BorderRadius.circular(99),
                                ),
                              ),
                            );
                          }),
                        ),
                        const SizedBox(height: 16),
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
                        ElevatedButton.icon(
                          onPressed: _nextOrFinish,
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AppColors.navy800,
                            foregroundColor: Colors.white,
                            padding: const EdgeInsets.symmetric(vertical: 15),
                            shape: RoundedRectangleBorder(
                              borderRadius: BorderRadius.circular(16),
                            ),
                          ),
                          icon: Icon(
                            isLast
                                ? Icons.login_rounded
                                : Icons.arrow_forward_rounded,
                            size: 20,
                          ),
                          label: Text(
                            isLast ? 'Mulai & Masuk Sekarang' : 'Lanjut',
                            style: const TextStyle(
                              fontWeight: FontWeight.bold,
                              fontSize: 15,
                            ),
                          ),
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

class _OnboardingIllustration extends StatelessWidget {
  final _OnboardingSlideData slide;
  final bool enableLottie;
  final bool highContrast;

  const _OnboardingIllustration({
    required this.slide,
    required this.enableLottie,
    required this.highContrast,
  });

  @override
  Widget build(BuildContext context) {
    final compact = MediaQuery.sizeOf(context).height < 760;
    final reduceMotion = MediaQuery.disableAnimationsOf(context);
    final stageHeight = compact ? 205.0 : 238.0;
    return SizedBox(
      height: stageHeight,
      child: Stack(
        alignment: Alignment.center,
        clipBehavior: Clip.hardEdge,
        children: [
          Positioned.fill(
            child: DecoratedBox(
              decoration: BoxDecoration(
                color: highContrast ? Colors.white : slide.accentBg,
                borderRadius: BorderRadius.circular(34),
                gradient: highContrast
                    ? null
                    : LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [
                          slide.accentBg,
                          Colors.white,
                          slide.accentBg.withValues(alpha: .72),
                        ],
                      ),
              ),
            ),
          ),
          if (!highContrast) ...[
            Positioned(
              left: -35,
              top: -56,
              child: Container(
                width: 180,
                height: 180,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: Colors.white.withValues(alpha: .48),
                ),
              ),
            ),
            Positioned(
              right: -40,
              bottom: -85,
              child: Container(
                width: 210,
                height: 210,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  color: slide.accentColor.withValues(alpha: .08),
                ),
              ),
            ),
          ],
          if (enableLottie)
            Positioned.fill(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 68, 8),
                child: Lottie.asset(
                  'assets/lottie/introduction/${slide.lottieAsset}',
                  repeat: !reduceMotion,
                  animate: !reduceMotion,
                  backgroundLoading: true,
                  fit: BoxFit.contain,
                  frameBuilder: (_, animation, composition) =>
                      composition != null
                      ? animation
                      : const Center(
                          child: SkeletonBlock(
                            width: 100,
                            height: 76,
                            radius: 16,
                          ),
                        ),
                  errorBuilder: (_, error, stackTrace) =>
                      const SizedBox.shrink(),
                ),
              ),
            ),
          Positioned(
            right: 4,
            bottom: compact ? 1 : 4,
            child: BinoMascot(
              pose: slide.pose,
              height: compact ? 126 : 146,
              semanticLabel: 'Karakter Bino: ${slide.title}',
            ),
          ),
          if (highContrast)
            Positioned(
              top: 10,
              left: 12,
              child: Icon(
                Icons.health_and_safety_rounded,
                color: AppColors.textMain,
                size: 22,
              ),
            ),
        ],
      ),
    );
  }
}

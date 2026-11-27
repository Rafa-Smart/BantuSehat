import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:lottie/lottie.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/bino_mascot.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../../core/widgets/glass_backdrop.dart';

class _OnboardingSlideData {
  final String eyebrow;
  final String title;
  final String description;
  final BinoPose pose;
  final Color accentBg;
  final Color accentColor;
  final List<String> highlights;

  const _OnboardingSlideData({
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.pose,
    required this.accentBg,
    required this.accentColor,
    required this.highlights,
  });
}

const _slides = <_OnboardingSlideData>[
  _OnboardingSlideData(
    eyebrow: '01 / KENALAN DENGAN BINO',
    title: 'Halo, aku Bino!',
    description:
        'Teman pendamping kesehatanmu di BantuSehat. Aku siap membantumu memahami keluhan awal dan menyiapkan konsultasi dokter.',
    pose: BinoPose.waving,
    accentBg: Color(0xFFE0F2FE),
    accentColor: AppColors.sky600,
    highlights: [
      'Bahasa ramah dan mudah dipahami',
      'Berbasis panduan klinis Kemenkes RI',
    ],
  ),
  _OnboardingSlideData(
    eyebrow: '02 / TRIASE & SKRINING',
    title: 'Ceritakan Keluhanmu',
    description:
        'Diskusikan gejala bersama Dokter AI atau ikuti skrining mandiri risiko penyakit prioritas sebelum berangkat ke faskes.',
    pose: BinoPose.doctor,
    accentBg: Color(0xFFDCFCE7),
    accentColor: Color(0xFF15803D),
    highlights: [
      'Deteksi tanda bahaya otomatis',
      'Konteks skrining terbawa ke Chat AI',
    ],
  ),
  _OnboardingSlideData(
    eyebrow: '03 / PINDAI & DETAK JANTUNG',
    title: 'Pindai Lebih Cerdas',
    description:
        'Foto hasil lab, kondisi kulit, atau luka untuk ringkasan cepat—plus ukur detak jantung istirahat lewat kamera + flash.',
    pose: BinoPose.lab,
    accentBg: Color(0xFFFFE4E6),
    accentColor: AppColors.rose600,
    highlights: [
      'LabScan LOINC, DermaScan, WoundScan',
      'Cek Detak Jantung Contact PPG',
    ],
  ),
  _OnboardingSlideData(
    eyebrow: '04 / FASKES, RME & DARURAT',
    title: 'Siap Saat Dibutuhkan',
    description:
        'Cari klinik atau apotek terdekat di peta, buat ringkasan medis SOAP untuk dokter, dan akses panduan darurat 119 kapan saja.',
    pose: BinoPose.search,
    accentBg: Color(0xFFFEF3C7),
    accentColor: Color(0xFFB45309),
    highlights: [
      'Peta faskes & informasi obat BPOM',
      'Akses Darurat 119 bahkan tanpa login',
    ],
  ),
  _OnboardingSlideData(
    eyebrow: '05 / PRIVASI & BATASAN MEDIS',
    title: 'Aman & Terkendali',
    description:
        'Data medismu terenkripsi sesuai UU PDP No. 27/2022. BantuSehat membantu langkah awal, sementara tenaga kesehatan tetap yang utama.',
    pose: BinoPose.checklist,
    accentBg: Color(0xFFE0E7FF),
    accentColor: Color(0xFF3730A3),
    highlights: [
      'Multi-akun keluarga terisolasi aman',
      'Hak unduh & hapus data kapan saja',
    ],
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
          child: Column(
            children: [
              // Top bar: Brand + Skip
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 12, 16, 4),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    Row(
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
                        Text(
                          'BantuSehat',
                          style: AppTypography.titleMedium.copyWith(
                            color: AppColors.navy800,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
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
                          // Mascot Stage + Lottie Ambient Pulse
                          SizedBox(
                            height: 225,
                            child: Stack(
                              alignment: Alignment.center,
                              children: [
                                if (widget.enableLottie &&
                                    !disableAnimations &&
                                    !highContrast)
                                  SizedBox(
                                    width: 220,
                                    height: 220,
                                    child: Lottie.asset(
                                      'assets/lottie/pulse_ring.json',
                                      repeat: true,
                                      fit: BoxFit.contain,
                                    ),
                                  )
                                else
                                  Container(
                                    width: 170,
                                    height: 170,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color: slide.accentBg,
                                    ),
                                  ),
                                BinoMascot(
                                  pose: slide.pose,
                                  height: 195,
                                  semanticLabel:
                                      'Karakter Bino: ${slide.title}',
                                ),
                              ],
                            ),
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
                                  style: AppTypography.displayLarge.copyWith(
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
                                ...slide.highlights.map(
                                  (point) => Padding(
                                    padding: const EdgeInsets.only(bottom: 6),
                                    child: Row(
                                      children: [
                                        Icon(
                                          Icons.check_circle_rounded,
                                          size: 16,
                                          color: slide.accentColor,
                                        ),
                                        const SizedBox(width: 8),
                                        Expanded(
                                          child: Text(
                                            point,
                                            style: AppTypography.caption
                                                .copyWith(
                                                  color: AppColors.navy800,
                                                  fontWeight: FontWeight.w600,
                                                ),
                                          ),
                                        ),
                                      ],
                                    ),
                                  ),
                                ),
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
                        return AnimatedContainer(
                          duration: disableAnimations
                              ? Duration.zero
                              : const Duration(milliseconds: 220),
                          margin: const EdgeInsets.symmetric(horizontal: 4),
                          width: active ? 26 : 8,
                          height: 8,
                          decoration: BoxDecoration(
                            color: active
                                ? AppColors.navy800
                                : AppColors.sky300,
                            borderRadius: BorderRadius.circular(99),
                          ),
                        );
                      }),
                    ),
                    const SizedBox(height: 16),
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
                      TextButton.icon(
                        onPressed: widget.onEmergency,
                        icon: const Icon(
                          Icons.emergency_rounded,
                          color: AppColors.rose600,
                          size: 18,
                        ),
                        label: const Text(
                          'Darurat Medis? Akses SOS 119 Tanpa Login',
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
    );
  }
}

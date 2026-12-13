// Unified Early Detection Hub Screen for BantuSehat Mobile.
// Organizes all non-diagnostic self-screening instruments into 4 clinical domains
// (Vision, Hearing & Tinnitus, Cognitive, Motor & Balance) with duration tags & methodology context.

import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../../core/widgets/frosted_glass_card.dart';
import '../state/healty_app_state.dart';
import 'anthropometry_screen.dart';
import 'astigmatism_screen.dart';
import 'bp_log_screen.dart';
import 'cognitive_screening_screen.dart';
import 'color_vision_screen.dart';
import 'early_detection_summary_screen.dart';
import 'fetal_movement_screen.dart';
import 'glucose_log_screen.dart';
import 'hand_tremor_screen.dart';
import 'hearing_screening_screen.dart';
import 'motor_screening_screen.dart';
import 'vision_suite_screen.dart';
import 'visual_acuity_screen.dart';

enum EarlyDetectionDomain { vision, hearing, cognitive, motor, metabolic }

class EarlyDetectionHubScreen extends StatefulWidget {
  final HealtyAppState appState;
  final EarlyDetectionDomain initialDomain;

  const EarlyDetectionHubScreen({
    super.key,
    required this.appState,
    this.initialDomain = EarlyDetectionDomain.vision,
  });

  @override
  State<EarlyDetectionHubScreen> createState() => _EarlyDetectionHubScreenState();
}

class _EarlyDetectionHubScreenState extends State<EarlyDetectionHubScreen> {
  late EarlyDetectionDomain _selectedDomain;

  @override
  void initState() {
    super.initState();
    _selectedDomain = widget.initialDomain;
  }

  void _push(Widget screen) {
    Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => screen));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.canvasBg,
      appBar: AppBar(
        title: Text(
          'Laboratorium Deteksi Dini',
          style: AppTypography.titleLarge.copyWith(color: AppColors.navy800),
        ),
        backgroundColor: Colors.transparent,
        elevation: 0,
      ),
      body: Container(
        decoration: const BoxDecoration(gradient: AppColors.canvasGradient),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(16, 8, 16, 28),
          children: [
            FrostedGlassCard(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.navy800,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: const Icon(
                          Icons.biotech_rounded,
                          color: Colors.white,
                          size: 22,
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text('SKRINING MANDIRI TERSTANDAR', style: AppTypography.eyebrow),
                            Text(
                              '5 Domain · 14 Modul Deteksi Dini',
                              style: AppTypography.titleLarge,
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 10),
                  Text(
                    'Setiap pemeriksaan dilengkapi panduan persiapan, mode latihan, indikator reliabilitas, dan visualisasi hasil. Bersifat indikatif non-diagnostik.',
                    style: AppTypography.bodySmall,
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(
                    onPressed: () => _push(
                      EarlyDetectionSummaryScreen(appState: widget.appState),
                    ),
                    icon: const Icon(Icons.summarize_rounded, size: 18),
                    label: const Text('Lihat Ringkasan Deteksi Dini'),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  _domainTab(
                    EarlyDetectionDomain.vision,
                    'Penglihatan',
                    Icons.visibility_rounded,
                    const Color(0xFF0284C7),
                  ),
                  const SizedBox(width: 8),
                  _domainTab(
                    EarlyDetectionDomain.hearing,
                    'Pendengaran',
                    Icons.hearing_rounded,
                    const Color(0xFF0F766E),
                  ),
                  const SizedBox(width: 8),
                  _domainTab(
                    EarlyDetectionDomain.cognitive,
                    'Kognitif',
                    Icons.psychology_rounded,
                    const Color(0xFF4F46E5),
                  ),
                  const SizedBox(width: 8),
                  _domainTab(
                    EarlyDetectionDomain.motor,
                    'Motorik',
                    Icons.gesture_rounded,
                    const Color(0xFFD97706),
                  ),
                  const SizedBox(width: 8),
                  _domainTab(
                    EarlyDetectionDomain.metabolic,
                    'Metabolik & Maternal',
                    Icons.monitor_heart_rounded,
                    const Color(0xFFDC2626),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ..._buildDomainCards(),
          ],
        ),
      ),
    );
  }

  Widget _domainTab(
    EarlyDetectionDomain domain,
    String label,
    IconData icon,
    Color accent,
  ) {
    final active = _selectedDomain == domain;
    return InkWell(
      onTap: () => setState(() => _selectedDomain = domain),
      borderRadius: BorderRadius.circular(16),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: active ? accent : Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: active ? accent : AppColors.sky200,
          ),
          boxShadow: active
              ? [
                  BoxShadow(
                    color: accent.withValues(alpha: 0.25),
                    blurRadius: 12,
                    offset: const Offset(0, 4),
                  ),
                ]
              : null,
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Icon(icon, size: 18, color: active ? Colors.white : accent),
            const SizedBox(width: 6),
            Text(
              label,
              style: TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w700,
                color: active ? Colors.white : AppColors.navy800,
              ),
            ),
          ],
        ),
      ),
    );
  }

  List<Widget> _buildDomainCards() {
    return switch (_selectedDomain) {
      EarlyDetectionDomain.vision => [
          _moduleCard(
            icon: Icons.visibility_rounded,
            accent: const Color(0xFF0284C7),
            title: 'Ketajaman Penglihatan (Adaptive Staircase)',
            subtitle: 'Tumbling E & Landolt C · 1-up 2-down logMAR · konversi Snellen & crowding bars',
            duration: '±2 mnt',
            badge: 'Tumbling E / Landolt C',
            onTap: () => _push(VisualAcuityScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.remove_red_eye_rounded,
            accent: const Color(0xFF0369A1),
            title: 'Suite Tugas Penglihatan Lanjutan (5 Tugas)',
            subtitle: 'Tugas layar eksploratif: kontras, grid pusat, baca dekat, duokrom, dan deteksi stimulus',
            duration: '±2–5 mnt',
            badge: '5 Tugas Eksploratif',
            onTap: () => _push(VisionSuiteScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.radar_rounded,
            accent: const Color(0xFF0284C7),
            title: 'Tugas Pola Garis Radial',
            subtitle: 'Eksplorasi persepsi pola garis pada layar; bukan pemeriksaan refraksi atau diagnosis astigmatisme.',
            duration: '±1 mnt',
            badge: 'Skrining Eksploratif',
            onTap: () => _push(AstigmatismScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.palette_rounded,
            accent: const Color(0xFF0EA5E9),
            title: 'Tugas Persepsi Warna Buatan (12 Stimulus)',
            subtitle: 'Stimulus prosedural untuk eksplorasi respons; bukan tes Ishihara/HRR',
            duration: '±2 mnt',
            badge: 'Protan · Deutan · Tritan',
            onTap: () => _push(ColorVisionScreen(appState: widget.appState)),
          ),
        ],
      EarlyDetectionDomain.hearing => [
          _moduleCard(
            icon: Icons.hearing_rounded,
            accent: const Color(0xFF0F766E),
            title: 'Pendengaran Nada Murni (Hughson-Westlake)',
            subtitle: 'Cek stereo L/R, 7 level logaritmik 250–8000 Hz, catch trials, & kurva audiogram relatif',
            duration: '±3 mnt',
            badge: 'Modified HW + Catch',
            onTap: () => _push(HearingScreeningScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.graphic_eq_rounded,
            accent: const Color(0xFF0D9488),
            title: 'Digits-in-Noise & Tinnitus THI-25 (FKUI-RSCM)',
            subtitle: 'Tugas 12 triplet Bahasa Indonesia (belum tervalidasi) & kuesioner dampak tinnitus THI-25',
            duration: '±3–5 mnt',
            badge: 'DIN SNR + THI-25',
            onTap: () => _push(
              HearingScreeningScreen(
                appState: widget.appState,
                initialTab: HearingScreeningTab.digitsInNoise,
              ),
            ),
          ),
        ],
      EarlyDetectionDomain.cognitive => [
          _moduleCard(
            icon: Icons.psychology_rounded,
            accent: const Color(0xFF4F46E5),
            title: 'Rangkaian Tugas Kognitif Mandiri (8 Tugas)',
            subtitle: 'PVT reaksi, memori 5 kata, TMT-A/B spasial, Stroop, rentang digit, pencocokan simbol, dan gambar jam. Bukan pengganti pemeriksaan kognitif klinis.',
            duration: '±2–8 mnt',
            badge: 'Skrining Eksploratif',
            onTap: () => _push(CognitiveScreeningScreen(appState: widget.appState)),
          ),
        ],
      EarlyDetectionDomain.motor => [
          _moduleCard(
            icon: Icons.gesture_rounded,
            accent: const Color(0xFFD97706),
            title: 'Spiral Archimedes FFT, Finger Tapping, & Romberg 2D',
            subtitle: 'Color-coded spiral + frekuensi tremor 3–12 Hz, Dual-Pad tapping fatigue slope, & Statokinesigram 15s + audio cue',
            duration: '±2–4 mnt',
            badge: 'FFT + Statokinesigram',
            onTap: () => _push(MotorScreeningScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.sensors_rounded,
            accent: const Color(0xFFB45309),
            title: 'Analisis Gerakan Tangan IMU (Akselerometer + Giroskop)',
            subtitle: 'Countdown 3 detik, 3 postur (Istirahat/Postural/Aksi), Hann-windowed PSD 1–15 Hz',
            duration: '±1 mnt',
            badge: 'IMU 50Hz + Spektrum',
            onTap: () => _push(HandTremorScreen(appState: widget.appState)),
          ),
        ],
      EarlyDetectionDomain.metabolic => [
          _moduleCard(
            icon: Icons.favorite_border_rounded,
            accent: const Color(0xFFE11D48),
            title: 'Catat Tekanan Darah (Tensi)',
            subtitle: 'Sistolik, diastolik, nadi, dan deteksi krisis hipertensi (ambang rumahan PERHI/ESC)',
            duration: '±1 mnt',
            badge: 'Klasifikasi AHA',
            onTap: () => _push(BpLogScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.water_drop_outlined,
            accent: const Color(0xFF0284C7),
            title: 'Catat Gula Darah',
            subtitle: 'GDP, GDS, 2 jam pascamakan, dan HbA1c sesuai ambang PERKENI 2021',
            duration: '±1 mnt',
            badge: 'PERKENI / ADA',
            onTap: () => _push(GlucoseLogScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.monitor_weight_outlined,
            accent: const Color(0xFF0D9488),
            title: 'Antropometri (BB, TB & IMT)',
            subtitle: 'IMT Asia-Pasifik WHO WPRO dan obesitas sentral Kemenkes (lingkar perut)',
            duration: '±1 mnt',
            badge: 'IMT Kemenkes',
            onTap: () => _push(AnthropometryScreen(appState: widget.appState)),
          ),
          _moduleCard(
            icon: Icons.child_friendly_rounded,
            accent: const Color(0xFFDB2777),
            title: 'Gerak Janin (Cardiff Count-to-Ten)',
            subtitle: 'Hitung 10 gerakan janin dalam 2 jam, dengan peringatan bila kurang',
            duration: '≤2 jam',
            badge: 'Obstetri / ANC',
            onTap: () => _push(FetalMovementScreen(appState: widget.appState)),
          ),
        ],
    };
  }

  Widget _moduleCard({
    required IconData icon,
    required Color accent,
    required String title,
    required String subtitle,
    required String duration,
    required String badge,
    required VoidCallback onTap,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: FrostedGlassCard(
        onTap: onTap,
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 48,
              height: 48,
              decoration: BoxDecoration(
                color: accent.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: accent.withValues(alpha: 0.25)),
              ),
              child: Icon(icon, color: accent, size: 24),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                        decoration: BoxDecoration(
                          color: accent.withValues(alpha: 0.1),
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          badge,
                          style: TextStyle(
                            fontSize: 10.5,
                            fontWeight: FontWeight.w700,
                            color: accent,
                          ),
                        ),
                      ),
                      const SizedBox(width: 6),
                      Text(duration, style: AppTypography.caption),
                    ],
                  ),
                  const SizedBox(height: 6),
                  Text(title, style: AppTypography.titleMedium),
                  const SizedBox(height: 3),
                  Text(subtitle, style: AppTypography.bodySmall),
                ],
              ),
            ),
            const SizedBox(width: 6),
            Icon(Icons.chevron_right_rounded, color: accent),
          ],
        ),
      ),
    );
  }
}

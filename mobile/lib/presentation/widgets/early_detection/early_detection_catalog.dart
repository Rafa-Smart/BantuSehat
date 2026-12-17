import 'package:flutter/material.dart';

import '../../../domain/services/early_detection/screening_evidence.dart';
import '../../state/healty_app_state.dart';
import '../../screens/anthropometry_screen.dart';
import '../../screens/astigmatism_screen.dart';
import '../../screens/bp_log_screen.dart';
import '../../screens/cognitive_screening_screen.dart';
import '../../screens/color_vision_screen.dart';
import '../../screens/fetal_movement_screen.dart';
import '../../screens/glucose_log_screen.dart';
import '../../screens/hand_tremor_screen.dart';
import '../../screens/hearing_screening_screen.dart';
import '../../screens/motor_screening_screen.dart';
import '../../screens/vision_suite_screen.dart';
import '../../screens/visual_acuity_screen.dart';
import '../../screens/heart_rate_screen.dart';

enum EarlyDetectionDomain {
  vision('Penglihatan'),
  hearing('Pendengaran'),
  cognitive('Kognitif'),
  motor('Motorik & tremor'),
  metabolic('Tubuh & kehamilan');

  const EarlyDetectionDomain(this.label);

  final String label;
}

class EarlyDetectionModule {
  const EarlyDetectionModule({
    required this.icon,
    required this.accent,
    required this.title,
    required this.subtitle,
    required this.badge,
    required this.duration,
    required this.evidenceTopic,
    required this.build,
  });

  final IconData icon;
  final Color accent;
  final String title;
  final String subtitle;
  final String badge;
  final String duration;
  final EvidenceTopic evidenceTopic;
  final Widget Function(HealtyAppState) build;
}

List<EarlyDetectionModule> earlyDetectionModules(
  EarlyDetectionDomain domain,
) => switch (domain) {
  EarlyDetectionDomain.vision => [
    EarlyDetectionModule(
      icon: Icons.visibility_rounded,
      accent: const Color(0xFF0284C7),
      title: 'Ketajaman Penglihatan (Adaptive Staircase)',
      subtitle: 'Tumbling E & Landolt C · 1-up 2-down logMAR · konversi Snellen & crowding bars',
      duration: '±2 mnt',
      badge: 'Tumbling E / Landolt C',
      evidenceTopic: EvidenceTopic.visualAcuity,
      build: (appState) => VisualAcuityScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.remove_red_eye_rounded,
      accent: const Color(0xFF0369A1),
      title: 'Suite Tugas Penglihatan Lanjutan (5 Tugas)',
      subtitle: 'Tugas layar eksploratif: kontras, grid pusat, baca dekat, duokrom, dan deteksi stimulus',
      duration: '±2–5 mnt',
      badge: '5 Tugas Eksploratif',
      evidenceTopic: EvidenceTopic.advancedVision,
      build: (appState) => VisionSuiteScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.radar_rounded,
      accent: const Color(0xFF0284C7),
      title: 'Tugas Pola Garis Radial',
      subtitle: 'Eksplorasi persepsi pola garis pada layar; bukan pemeriksaan refraksi atau diagnosis astigmatisme.',
      duration: '±1 mnt',
      badge: 'Skrining Eksploratif',
      evidenceTopic: EvidenceTopic.radialLines,
      build: (appState) => AstigmatismScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.palette_rounded,
      accent: const Color(0xFF0EA5E9),
      title: 'Tugas Persepsi Warna Buatan (12 Stimulus)',
      subtitle: 'Stimulus prosedural untuk eksplorasi respons; bukan tes Ishihara/HRR',
      duration: '±2 mnt',
      badge: 'Stimulus buatan',
      evidenceTopic: EvidenceTopic.colorVision,
      build: (appState) => ColorVisionScreen(appState: appState),
    ),
  ],
  EarlyDetectionDomain.hearing => [
    EarlyDetectionModule(
      icon: Icons.hearing_rounded,
      accent: const Color(0xFF0F766E),
      title: 'Pendengaran Nada Murni (Hughson-Westlake)',
      subtitle: 'Cek stereo L/R, 7 level logaritmik 250–8000 Hz, catch trials, & kurva audiogram relatif',
      duration: '±3 mnt',
      badge: 'Modified HW + Catch',
      evidenceTopic: EvidenceTopic.hearing,
      build: (appState) => HearingScreeningScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.graphic_eq_rounded,
      accent: const Color(0xFF0D9488),
      title: 'Digits-in-Noise & Tinnitus THI-25',
      subtitle: 'Tugas 12 triplet Bahasa Indonesia (belum tervalidasi) & kuesioner dampak tinnitus THI-25',
      duration: '±3–5 mnt',
      badge: 'DIN SNR + THI-25',
      evidenceTopic: EvidenceTopic.hearing,
      build: (appState) => HearingScreeningScreen(
        appState: appState,
        initialTab: HearingScreeningTab.digitsInNoise,
      ),
    ),
  ],
  EarlyDetectionDomain.cognitive => [
    EarlyDetectionModule(
      icon: Icons.psychology_rounded,
      accent: const Color(0xFF4F46E5),
      title: 'Rangkaian Tugas Kognitif Mandiri (8 Tugas)',
      subtitle: 'PVT reaksi, memori 5 kata, TMT-A/B spasial, Stroop, rentang digit, pencocokan simbol, dan gambar jam. Bukan pengganti pemeriksaan kognitif klinis.',
      duration: '±2–8 mnt',
      badge: 'Skrining Eksploratif',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (appState) => CognitiveScreeningScreen(appState: appState),
    ),
  ],
  EarlyDetectionDomain.motor => [
    EarlyDetectionModule(
      icon: Icons.gesture_rounded,
      accent: const Color(0xFFD97706),
      title: 'Spiral Archimedes FFT, Finger Tapping, & Romberg 2D',
      subtitle: 'Color-coded spiral + frekuensi tremor 3–12 Hz, Dual-Pad tapping fatigue slope, & Statokinesigram 15s + audio cue',
      duration: '±2–4 mnt',
      badge: 'FFT + Statokinesigram',
      evidenceTopic: EvidenceTopic.motor,
      build: (appState) => MotorScreeningScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.sensors_rounded,
      accent: const Color(0xFFB45309),
      title: 'Analisis Gerakan Tangan IMU (Akselerometer + Giroskop)',
      subtitle: 'Countdown 3 detik, 3 postur (Istirahat/Postural/Aksi), Hann-windowed PSD 1–15 Hz',
      duration: '±1 mnt',
      badge: 'IMU 50Hz + Spektrum',
      evidenceTopic: EvidenceTopic.handTremor,
      build: (appState) => HandTremorScreen(appState: appState),
    ),
  ],
  EarlyDetectionDomain.metabolic => [
    EarlyDetectionModule(
      icon: Icons.monitor_heart_outlined,
      accent: const Color(0xFFBE123C),
      title: 'Detak jantung (kamera PPG)',
      subtitle: 'Perkiraan nadi dengan kamera belakang dan flash, atau catat hasil manual.',
      duration: '±1 mnt',
      badge: 'PPG kamera',
      evidenceTopic: EvidenceTopic.pulse,
      build: (appState) => HeartRateScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.favorite_border_rounded,
      accent: const Color(0xFFE11D48),
      title: 'Catat Tekanan Darah (Tensi)',
      subtitle: 'Catat sistolik, diastolik, dan nadi dari alat ukur untuk melihat riwayat.',
      duration: '±1 mnt',
      badge: 'Log rumahan',
      evidenceTopic: EvidenceTopic.bloodPressure,
      build: (appState) => BpLogScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.water_drop_outlined,
      accent: const Color(0xFF0284C7),
      title: 'Catat Gula Darah',
      subtitle:
          'GDP, GDS, 2 jam pascamakan, dan HbA1c sesuai ambang PERKENI 2021',
      duration: '±1 mnt',
      badge: 'PERKENI / ADA',
      evidenceTopic: EvidenceTopic.glucose,
      build: (appState) => GlucoseLogScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.monitor_weight_outlined,
      accent: const Color(0xFF0D9488),
      title: 'Antropometri (BB, TB & IMT)',
      subtitle: 'IMT Asia-Pasifik WHO WPRO dan obesitas sentral Kemenkes (lingkar perut)',
      duration: '±1 mnt',
      badge: 'IMT Kemenkes',
      evidenceTopic: EvidenceTopic.anthropometry,
      build: (appState) => AnthropometryScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.child_friendly_rounded,
      accent: const Color(0xFFDB2777),
      title: 'Gerak Janin (Cardiff Count-to-Ten)',
      subtitle: 'Catat gerakan janin. Perubahan pola biasanya perlu dinilai bidan atau dokter.',
      duration: '≤2 jam',
      badge: 'Obstetri / ANC',
      evidenceTopic: EvidenceTopic.fetalMovement,
      build: (appState) => FetalMovementScreen(appState: appState),
    ),
  ],
};

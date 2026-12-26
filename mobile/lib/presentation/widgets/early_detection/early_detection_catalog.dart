import 'package:flutter/material.dart';

import '../../../domain/services/early_detection/screening_evidence.dart';
import '../../../domain/services/early_detection/test_guides.dart';
import '../../state/healty_app_state.dart';
import '../../screens/anthropometry_screen.dart';
import '../../screens/astigmatism_screen.dart';
import '../../screens/body_timeline_screen.dart';
import '../../screens/bp_log_screen.dart';
import '../../screens/simple_log_configs.dart';
import '../../screens/simple_log_screen.dart';
import '../../screens/cognitive_screening_screen.dart';
import '../../screens/color_vision_screen.dart';
import '../../screens/fetal_movement_screen.dart';
import '../../screens/glucose_log_screen.dart';
import '../../screens/hand_tremor_screen.dart';
import '../../screens/hearing_screening_screen.dart';
import '../../screens/motor_screening_screen.dart';
import '../../screens/vision_suite_screen.dart';
import '../../screens/visual_acuity_screen.dart';

enum EarlyDetectionDomain {
  vision('Penglihatan'),
  hearing('Pendengaran'),
  cognitive('Daya ingat & berpikir'),
  motor('Gerak & keseimbangan'),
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
    this.evidenceTopic,
    required this.build,
  });

  final IconData icon;
  final Color accent;
  final String title;
  final String subtitle;
  final String badge;
  final String duration;
  final EvidenceTopic? evidenceTopic;
  final Widget Function(HealtyAppState) build;
}

/// Satu kartu per tes: judul, kalimat tujuan, dan lama tes diambil dari panduan tes agar selalu sama.
EarlyDetectionModule _guideModule(
  TestGuideId id, {
  required IconData icon,
  required Color accent,
  required String badge,
  required EvidenceTopic evidenceTopic,
  required Widget Function(HealtyAppState) build,
  String? title,
}) {
  final g = testGuide(id);
  return EarlyDetectionModule(
    icon: icon,
    accent: accent,
    title: title ?? g.title,
    subtitle: g.summary,
    badge: badge,
    duration: g.duration,
    evidenceTopic: evidenceTopic,
    build: build,
  );
}

List<EarlyDetectionModule> earlyDetectionModules(
  EarlyDetectionDomain domain,
) => switch (domain) {
  EarlyDetectionDomain.vision => [
    _guideModule(
      TestGuideId.acuity,
      icon: Icons.visibility_rounded,
      accent: const Color(0xFF0284C7),
      badge: 'Jarak jauh',
      title: 'Tes Ketajaman Mata',
      evidenceTopic: EvidenceTopic.visualAcuity,
      build: (a) => VisualAcuityScreen(appState: a),
    ),
    _guideModule(
      TestGuideId.contrast,
      icon: Icons.remove_red_eye_rounded,
      accent: const Color(0xFF0369A1),
      badge: 'Cahaya redup',
      evidenceTopic: EvidenceTopic.advancedVision,
      build: (a) =>
          VisionSuiteScreen(appState: a, initialTest: VisionSubTest.contrast),
    ),
    _guideModule(
      TestGuideId.amsler,
      icon: Icons.grid_on_rounded,
      accent: const Color(0xFF0369A1),
      badge: 'Pusat pandangan',
      evidenceTopic: EvidenceTopic.advancedVision,
      build: (a) =>
          VisionSuiteScreen(appState: a, initialTest: VisionSubTest.amsler),
    ),
    _guideModule(
      TestGuideId.jaeger,
      icon: Icons.menu_book_rounded,
      accent: const Color(0xFF0369A1),
      badge: 'Jarak dekat',
      evidenceTopic: EvidenceTopic.advancedVision,
      build: (a) =>
          VisionSuiteScreen(appState: a, initialTest: VisionSubTest.jaeger),
    ),
    _guideModule(
      TestGuideId.duochrome,
      icon: Icons.contrast_rounded,
      accent: const Color(0xFF0369A1),
      badge: 'Kacamata',
      evidenceTopic: EvidenceTopic.advancedVision,
      build: (a) =>
          VisionSuiteScreen(appState: a, initialTest: VisionSubTest.duochrome),
    ),
    _guideModule(
      TestGuideId.visualField,
      icon: Icons.center_focus_strong_rounded,
      accent: const Color(0xFF0369A1),
      badge: 'Tepi pandangan',
      evidenceTopic: EvidenceTopic.advancedVision,
      build: (a) => VisionSuiteScreen(
        appState: a,
        initialTest: VisionSubTest.visualField,
      ),
    ),
    _guideModule(
      TestGuideId.astigmatism,
      icon: Icons.radar_rounded,
      accent: const Color(0xFF0284C7),
      badge: 'Mata silinder',
      evidenceTopic: EvidenceTopic.radialLines,
      build: (a) => AstigmatismScreen(appState: a),
    ),
    _guideModule(
      TestGuideId.colorVision,
      icon: Icons.palette_rounded,
      accent: const Color(0xFF0EA5E9),
      badge: 'Gambar buatan',
      evidenceTopic: EvidenceTopic.colorVision,
      build: (a) => ColorVisionScreen(appState: a),
    ),
  ],
  EarlyDetectionDomain.hearing => [
    _guideModule(
      TestGuideId.pureTone,
      icon: Icons.hearing_rounded,
      accent: const Color(0xFF0F766E),
      badge: 'Headphone',
      evidenceTopic: EvidenceTopic.hearing,
      build: (a) => HearingScreeningScreen(appState: a),
    ),
  ],
  EarlyDetectionDomain.cognitive => [
    _guideModule(
      TestGuideId.reaction,
      icon: Icons.bolt_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Perhatian',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.reaction,
      ),
    ),
    _guideModule(
      TestGuideId.recall,
      icon: Icons.psychology_alt_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Ingatan',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.recall,
      ),
    ),
    _guideModule(
      TestGuideId.trail,
      icon: Icons.timeline_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Kecepatan berpikir',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.trail,
      ),
    ),
    _guideModule(
      TestGuideId.tmtB,
      icon: Icons.alt_route_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Kelenturan berpikir',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.tmtB,
      ),
    ),
    _guideModule(
      TestGuideId.stroop,
      icon: Icons.palette_outlined,
      accent: const Color(0xFF4F46E5),
      badge: 'Fokus',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.stroop,
      ),
    ),
    _guideModule(
      TestGuideId.digitSpan,
      icon: Icons.pin_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Ingatan kerja',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.digitSpan,
      ),
    ),
    _guideModule(
      TestGuideId.sdmt,
      icon: Icons.category_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Kecepatan berpikir',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.sdmt,
      ),
    ),
    _guideModule(
      TestGuideId.clockDrawing,
      icon: Icons.schedule_rounded,
      accent: const Color(0xFF4F46E5),
      badge: 'Merencanakan',
      evidenceTopic: EvidenceTopic.cognitive,
      build: (a) => CognitiveScreeningScreen(
        appState: a,
        initialTask: CognitiveTaskType.clockDrawing,
      ),
    ),
  ],
  EarlyDetectionDomain.motor => [
    EarlyDetectionModule(
      icon: Icons.gesture_rounded,
      accent: const Color(0xFFD97706),
      title: 'Tes Spiral, Ketuk Jari & Keseimbangan',
      subtitle: 'Gambar spiral untuk melihat getaran tangan (tremor 3–12 Hz), ketuk layar untuk melihat kecepatan dan rasa lelah, lalu berdiri diam 15 detik untuk tes keseimbangan.',
      duration: '±2–4 mnt',
      badge: 'Spiral · Ketukan · Keseimbangan',
      evidenceTopic: EvidenceTopic.motor,
      build: (appState) => MotorScreeningScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.sensors_rounded,
      accent: const Color(0xFFB45309),
      title: 'Rekam Getaran Tangan (Sensor Ponsel)',
      subtitle: 'Hitung mundur 3 detik, lalu pegang ponsel dalam 3 posisi (diam, tangan terangkat, bergerak) untuk mengukur getaran tangan.',
      duration: '±1 mnt',
      badge: 'Sensor ponsel',
      evidenceTopic: EvidenceTopic.handTremor,
      build: (appState) => HandTremorScreen(appState: appState),
    ),
  ],
  EarlyDetectionDomain.metabolic => [
    EarlyDetectionModule(
      icon: Icons.favorite_border_rounded,
      accent: const Color(0xFFE11D48),
      title: 'Catat Tekanan Darah (Tensi)',
      subtitle: 'Catat angka atas (sistolik), angka bawah (diastolik), dan nadi dari tensimeter untuk melihat riwayat.',
      duration: '±1 mnt',
      badge: 'Catatan di rumah',
      evidenceTopic: EvidenceTopic.bloodPressure,
      build: (appState) => BpLogScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.water_drop_outlined,
      accent: const Color(0xFF0284C7),
      title: 'Catat Gula Darah',
      subtitle: 'Gula darah puasa, sewaktu, 2 jam setelah makan, dan rata-rata 3 bulan (HbA1c) menurut batas PERKENI 2021.',
      duration: '±1 mnt',
      badge: 'PERKENI / ADA',
      evidenceTopic: EvidenceTopic.glucose,
      build: (appState) => GlucoseLogScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.monitor_weight_outlined,
      accent: const Color(0xFF0D9488),
      title: 'Berat, Tinggi & Lingkar Perut (IMT)',
      subtitle: 'Hitung indeks berat badan (IMT) standar Asia-Pasifik WHO dan cek lemak perut berlebih menurut Kemenkes.',
      duration: '±1 mnt',
      badge: 'IMT Kemenkes',
      evidenceTopic: EvidenceTopic.anthropometry,
      build: (appState) => AnthropometryScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.thermostat_rounded,
      accent: const Color(0xFFEA580C),
      title: 'Catat Suhu Tubuh',
      subtitle: 'Catat suhu dari termometer dan lihat apakah Anda demam, normal, atau terlalu rendah.',
      duration: '±1 mnt',
      badge: 'Kemenkes',
      build: (appState) =>
          SimpleLogScreen(appState: appState, config: temperatureLog),
    ),
    EarlyDetectionModule(
      icon: Icons.air_rounded,
      accent: const Color(0xFF0891B2),
      title: 'Catat Kadar Oksigen (SpO₂)',
      subtitle: 'Catat angka dari oksimeter jari. Di bawah 95% perlu diperhatikan, di bawah 90% perlu pertolongan segera.',
      duration: '±1 mnt',
      badge: 'WHO',
      build: (appState) => SimpleLogScreen(appState: appState, config: spo2Log),
    ),
    EarlyDetectionModule(
      icon: Icons.bedtime_rounded,
      accent: const Color(0xFF6366F1),
      title: 'Catat Tidur',
      subtitle: 'Catat lama dan kualitas tidur tiap hari, lalu lihat apakah tidur Anda cukup (7–9 jam untuk dewasa).',
      duration: '±1 mnt',
      badge: 'Kemenkes',
      build: (appState) =>
          SimpleLogScreen(appState: appState, config: sleepLog),
    ),
    EarlyDetectionModule(
      icon: Icons.timeline_rounded,
      accent: const Color(0xFF0F766E),
      title: 'Linimasa Tubuh',
      subtitle: 'Lihat semua catatan tubuh per tanggal dan status tiap hari: baik, perlu perhatian, atau segera periksa.',
      duration: 'Riwayat',
      badge: 'Ringkasan',
      build: (appState) => BodyTimelineScreen(appState: appState),
    ),
    EarlyDetectionModule(
      icon: Icons.child_friendly_rounded,
      accent: const Color(0xFFDB2777),
      title: 'Hitung Gerakan Bayi (Sampai 10)',
      subtitle: 'Catat gerakan bayi dalam kandungan. Bila polanya berubah, periksakan ke bidan atau dokter.',
      duration: '≤2 jam',
      badge: 'Kehamilan',
      evidenceTopic: EvidenceTopic.fetalMovement,
      build: (appState) => FetalMovementScreen(appState: appState),
    ),
  ],
};

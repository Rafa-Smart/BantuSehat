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

List<EarlyDetectionModule> earlyDetectionModules(EarlyDetectionDomain domain) =>
    switch (domain) {
      EarlyDetectionDomain.vision => [
        EarlyDetectionModule(
          icon: Icons.visibility_rounded,
          accent: const Color(0xFF0284C7),
          title: 'Tes Ketajaman Mata',
          subtitle: 'Tunjuk arah huruf E atau C yang makin kecil untuk melihat seberapa jelas penglihatan Anda (skala logMAR & Snellen).',
          duration: '±2 mnt',
          badge: 'Huruf E / C',
          evidenceTopic: EvidenceTopic.visualAcuity,
          build: (appState) => VisualAcuityScreen(appState: appState),
        ),
        EarlyDetectionModule(
          icon: Icons.remove_red_eye_rounded,
          accent: const Color(0xFF0369A1),
          title: 'Lima Tes Penglihatan Lainnya',
          subtitle: 'Tes awal di layar: warna samar (kontras), garis kotak di tengah pandangan, baca dekat, merah-hijau, dan titik di tepi pandangan.',
          duration: '±2–5 mnt',
          badge: '5 Tes Awal',
          evidenceTopic: EvidenceTopic.advancedVision,
          build: (appState) => VisionSuiteScreen(appState: appState),
        ),
        EarlyDetectionModule(
          icon: Icons.radar_rounded,
          accent: const Color(0xFF0284C7),
          title: 'Tes Pola Garis Memancar',
          subtitle: 'Lihat apakah ada garis yang tampak lebih tegas. Ini bukan tes ukuran kacamata dan bukan diagnosis mata silinder (astigmatisme).',
          duration: '±1 mnt',
          badge: 'Tes Awal',
          evidenceTopic: EvidenceTopic.radialLines,
          build: (appState) => AstigmatismScreen(appState: appState),
        ),
        EarlyDetectionModule(
          icon: Icons.palette_rounded,
          accent: const Color(0xFF0EA5E9),
          title: 'Tes Membedakan Warna (12 Gambar)',
          subtitle: 'Gambar titik warna buatan aplikasi untuk tes awal. Bukan tes buta warna resmi (Ishihara/HRR).',
          duration: '±2 mnt',
          badge: 'Gambar buatan',
          evidenceTopic: EvidenceTopic.colorVision,
          build: (appState) => ColorVisionScreen(appState: appState),
        ),
      ],
      EarlyDetectionDomain.hearing => [
        EarlyDetectionModule(
          icon: Icons.hearing_rounded,
          accent: const Color(0xFF0F766E),
          title: 'Tes Nada Pendengaran',
          subtitle: 'Cek suara kiri-kanan, lalu dengarkan nada 250–8000 Hz di berbagai volume untuk grafik pendengaran (audiogram) perkiraan.',
          duration: '±3 mnt',
          badge: 'Nada rendah–tinggi',
          evidenceTopic: EvidenceTopic.hearing,
          build: (appState) => HearingScreeningScreen(appState: appState),
        ),
        EarlyDetectionModule(
          icon: Icons.graphic_eq_rounded,
          accent: const Color(0xFF0D9488),
          title: 'Tes Angka dalam Bising & Telinga Berdenging',
          subtitle: 'Tangkap 12 rangkaian tiga angka di tengah bising (belum teruji resmi) dan isi kuesioner telinga berdenging (THI-25).',
          duration: '±3–5 mnt',
          badge: 'Angka · Kuesioner',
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
          title: 'Tes Daya Ingat & Berpikir (8 Tes)',
          subtitle: 'Tes reaksi, mengingat 5 kata, menyambung titik, kata dan warna, urutan angka, mencocokkan simbol, dan menggambar jam. Bukan pengganti pemeriksaan dokter.',
          duration: '±2–8 mnt',
          badge: 'Tes Awal',
          evidenceTopic: EvidenceTopic.cognitive,
          build: (appState) => CognitiveScreeningScreen(appState: appState),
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

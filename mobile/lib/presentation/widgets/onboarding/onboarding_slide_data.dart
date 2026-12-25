import '../../../core/widgets/bino_mascot.dart';

/// Data satu slide perkenalan. Warna tidak disimpan di sini: seluruh slide
/// memakai palet design kit (navy + sky) agar konsisten.
class OnboardingSlideData {
  final String eyebrow;
  final String title;
  final String description;
  final BinoPose pose;
  final String lottieAsset;

  const OnboardingSlideData({
    required this.eyebrow,
    required this.title,
    required this.description,
    required this.pose,
    required this.lottieAsset,
  });
}

const onboardingSlides = <OnboardingSlideData>[
  OnboardingSlideData(
    eyebrow: '01 / KENALAN',
    title: 'Halo, aku Bino!',
    description: 'Teman untuk memahami langkah kesehatan berikutnya.',
    pose: BinoPose.waving,
    lottieAsset: 'health_welcome.json',
  ),
  OnboardingSlideData(
    eyebrow: '02 / KELUHAN & SKRINING',
    title: 'Ceritakan Keluhanmu',
    description: 'Ceritakan gejala atau mulai skrining mandiri.',
    pose: BinoPose.doctor,
    lottieAsset: 'doctor_patient.json',
  ),
  OnboardingSlideData(
    eyebrow: '03 / PINDAI CERDAS',
    title: 'Baca Lab, Kulit & Luka',
    description: 'Bawa hasil pemeriksaan ke satu tempat.',
    pose: BinoPose.lab,
    lottieAsset: 'document_scan.json',
  ),
  OnboardingSlideData(
    eyebrow: '04 / FASKES & DARURAT',
    title: 'Siap Saat Dibutuhkan',
    description: 'Cari bantuan dan siapkan ringkasan untuk dokter.',
    pose: BinoPose.firstAid,
    lottieAsset: 'emergency_ambulance.json',
  ),
  OnboardingSlideData(
    eyebrow: '05 / PRIVASI & AMAN',
    title: 'Data Aman & Terkendali',
    description: 'Kamu mengatur data. Dokter tetap jadi andalan.',
    pose: BinoPose.checklist,
    lottieAsset: 'privacy_security.json',
  ),
];

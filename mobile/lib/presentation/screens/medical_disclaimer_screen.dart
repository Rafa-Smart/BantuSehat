import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../widgets/legal/legal_document_widgets.dart';
import '../widgets/healty_app_bar.dart';

/// Disclaimer medis & batas tanggung jawab. Isi disalin dari
/// `web/src/app/disclaimer-medis/page.tsx` agar pernyataan sama di web dan mobile.
class MedicalDisclaimerScreen extends StatelessWidget {
  const MedicalDisclaimerScreen({super.key});

  Future<void> _call119(BuildContext context) async {
    final messenger = ScaffoldMessenger.of(context);
    final launched = await launchUrl(Uri(scheme: 'tel', path: '119'));
    if (!launched) {
      messenger.showSnackBar(
        const SnackBar(
          content: Text(
            'Tidak dapat membuka aplikasi telepon. Hubungi 119 secara manual.',
          ),
          behavior: SnackBarBehavior.floating,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: const Text('Disclaimer Medis'),
        backgroundColor: Theme.of(context).colorScheme.inversePrimary,
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
              decoration: BoxDecoration(
                color: const Color(0xFFFEF3C7),
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: const Color(0xFFFCD34D)),
              ),
              child: Text(
                'Standar Keselamatan Pasien & Etika Medis',
                style: AppTypography.caption.copyWith(
                  color: const Color(0xFF92400E),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              'Disclaimer Medis & Batas Tanggung Jawab',
              style: AppTypography.headlineMedium.copyWith(
                color: AppColors.navy800,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 8),
            const LegalParagraph(
              'Mohon membaca pernyataan ini dengan saksama sebelum menggunakan layanan BantuSehat (MediCore AI). '
              'Penggunaan platform ini tunduk pada batas-batas klinis, etika kedokteran, dan regulasi kesehatan '
              'yang berlaku di Republik Indonesia.',
            ),
            const SizedBox(height: 16),
            _EmergencyCallout(onCall: () => _call119(context)),
            const SizedBox(height: 24),
            LegalSection(
              title: '1. Status Clinical Decision Support System (CDSS)',
              children: const [
                LegalParagraph(
                  'HEALTY adalah sistem pendukung keputusan klinis digital (Clinical Decision Support System / CDSS) '
                  'yang memanfaatkan model kecerdasan buatan untuk membantu skrining awal, stratifikasi triase, '
                  'dan edukasi kesehatan masyarakat.',
                ),
                LegalInfoCard(
                  title: 'Bukan Pengganti Diagnosis Dokter',
                  body:
                      'Seluruh luaran teks chatbot, interpretasi normalisasi laboratorium LabScan, peta panas Grad-CAM '
                      'DermaScan, dan evaluasi luka WoundScan BUKAN merupakan diagnosis medis definitif, prognosis resmi, '
                      'atau instruksi terapi final. Seluruh analisis bersifat edukatif dan indikatif guna membantu tenaga '
                      'medis di fasilitas kesehatan primer.',
                  icon: Icons.info_outline_rounded,
                  accent: AppColors.sky600,
                ),
              ],
            ),
            const SizedBox(height: 24),
            LegalSection(
              title: '2. Standar Regulasi KMK 1186 & BPOM',
              children: const [
                LegalParagraph(
                  'Meskipun HEALTY mengacu secara ketat pada regulasi resmi Kementerian Kesehatan RI:',
                ),
                LegalInfoCard(
                  title: 'KMK No. HK.01.07/MENKES/1186/2022',
                  body: 'Panduan Praktik Klinis Dokter di Faskes Tingkat Pertama (FKTP) digunakan sebagai basis bukti logika triase.',
                  icon: Icons.verified_outlined,
                  accent: AppColors.sky600,
                ),
                LegalInfoCard(
                  title: 'BPOM PIONAS',
                  body: 'Pusat Informasi Obat Nasional Badan POM RI digunakan sebagai referensi katalog obat bebas resmi dan NIE.',
                  icon: Icons.medication_outlined,
                  accent: AppColors.triageGreen,
                ),
                LegalParagraph(
                  'Setiap keputusan mengonsumsi atau menghentikan obat keras (lingkaran merah / bertanda K) harus melalui '
                  'resep dan supervisi dokter serta apoteker berizin.',
                ),
              ],
            ),
            const SizedBox(height: 24),
            const LegalSection(
              title: '3. Batasan Tanggung Jawab Hukum',
              children: [
                LegalParagraph(
                  'Pengembang platform BantuSehat, dewan juri Traspac Competition 2027, dan pihak terafiliasi tidak '
                  'bertanggung jawab atas segala kerugian materiil, cedera fisik, perburukan penyakit, atau kematian '
                  'yang disebabkan oleh:',
                ),
                LegalBulletList(
                  items: [
                    'Pengambilan keputusan medis mandiri tanpa konsultasi langsung ke dokter atau rumah sakit.',
                    'Keterlambatan mencari pertolongan medis darurat karena menunggu hasil analisis AI.',
                    'Ketidaktepatan analisis yang diakibatkan oleh foto buram, teks terpotong, atau informasi palsu yang diinputkan pengguna.',
                    'Gangguan jaringan seluler atau keterbatasan satelit GPS saat penentuan faskes terdekat.',
                  ],
                  icon: Icons.chevron_right_rounded,
                  iconColor: AppColors.triageRed,
                ),
              ],
            ),
            const SizedBox(height: 28),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.surfaceSoft,
                borderRadius: BorderRadius.circular(14),
              ),
              child: Text(
                'Dengan terus mengakses dan menggunakan layanan BantuSehat, Anda menyatakan telah membaca, memahami, '
                'dan menyetujui seluruh ketentuan dalam Disclaimer Medis ini.',
                style: AppTypography.caption.copyWith(
                  color: AppColors.textMuted,
                  height: 1.5,
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _EmergencyCallout extends StatelessWidget {
  final VoidCallback onCall;

  const _EmergencyCallout({required this.onCall});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFFFF1F2),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFFDA4AF), width: 2),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.warning_amber_rounded, color: Color(0xFFE11D48)),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  'PROTOKOL KEGAWATDARURATAN 119',
                  style: AppTypography.bodyMedium.copyWith(
                    color: const Color(0xFF9F1239),
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            'Aplikasi ini TIDAK DIRANCANG untuk menangani situasi gawat darurat yang mengancam nyawa. '
            'Jika Anda, anggota keluarga, atau orang di sekitar mengalami nyeri dada menjalar, sesak napas berat, '
            'hilang kesadaran mendadak, tanda stroke (kelemahan sebelah anggota gerak / bicara pelo), kejang, '
            'atau perdarahan hebat, SEGERA HUBUNGI 119 atau kunjungi Instalasi Gawat Darurat (IGD) rumah sakit '
            'terdekat detik ini juga.',
            style: AppTypography.caption.copyWith(
              color: const Color(0xFF881337),
              height: 1.5,
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            style: FilledButton.styleFrom(
              backgroundColor: const Color(0xFFE11D48),
            ),
            onPressed: onCall,
            icon: const Icon(Icons.call_rounded),
            label: const Text('Hubungi 119'),
          ),
        ],
      ),
    );
  }
}

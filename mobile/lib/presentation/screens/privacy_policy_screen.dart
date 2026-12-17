import 'package:flutter/material.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_typography.dart';
import '../widgets/legal/legal_document_widgets.dart';
import '../widgets/healty_app_bar.dart';

/// Kebijakan privasi (UU PDP No. 27/2022). Isi disalin dari
/// `web/src/app/privasi/page.tsx` dan komponen `web/src/presentation/legal/`.
class PrivacyPolicyScreen extends StatelessWidget {
  const PrivacyPolicyScreen({super.key});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(
        title: const Text('Kebijakan Privasi'),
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
                color: const Color(0xFFE0F2FE),
                borderRadius: BorderRadius.circular(999),
                border: Border.all(color: const Color(0xFF7DD3FC)),
              ),
              child: Text(
                'Regulasi Resmi UU PDP No. 27/2022',
                style: AppTypography.caption.copyWith(
                  color: const Color(0xFF075985),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
            const SizedBox(height: 12),
            Text(
              'Kebijakan Privasi',
              style: AppTypography.headlineMedium.copyWith(
                color: AppColors.navy800,
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 8),
            const LegalParagraph(
              'Halaman ini menjelaskan informasi kesehatan yang dipakai HEALTY, alasan pemrosesannya, dan pilihan '
              'yang tersedia bagi Anda. Data kesehatan termasuk data pribadi yang perlu ditangani dengan hati-hati.',
            ),
            const SizedBox(height: 20),
            LegalSection(
              title: '1. Prinsip Pemrosesan Data Pribadi Kesehatan',
              children: const [
                LegalParagraph(
                  'Data medis (rekam konsultasi triase, citra lesi/luka, hasil laboratorium) tergolong sebagai '
                  'Data Pribadi yang Bersifat Spesifik sesuai Pasal 4 ayat (2) UU PDP. Kami hanya memproses data '
                  'Anda dengan dasar persetujuan eksplisit yang sah (explicit consent) yang terekam dengan timestamp '
                  'dan versi persetujuan resmi.',
                ),
                LegalInfoCard(
                  title: 'Sanitasi Log Zero-PII',
                  body: 'Log aplikasi dibatasi agar tidak memuat isi keluhan, NIK, atau koordinat mentah.',
                  icon: Icons.check_circle_outline_rounded,
                  accent: AppColors.sky600,
                ),
                LegalInfoCard(
                  title: 'Koneksi HTTPS',
                  body:
                      'Saat situs diakses melalui HTTPS, data dikirim melalui koneksi terenkripsi. Periksa alamat dan ikon '
                      'keamanan browser sebelum mengirim informasi kesehatan.',
                  icon: Icons.lock_outline_rounded,
                  accent: AppColors.triageGreen,
                ),
              ],
            ),
            const SizedBox(height: 24),
            const LegalSection(
              title: '2. Hak Subjek Data Pasien',
              children: [
                LegalParagraph(
                  'Berdasarkan Bab IV UU PDP, sebagai subjek data Anda memiliki hak-hak fundamental berikut:',
                ),
                _RightItem(
                  number: '01',
                  title: 'Hak Mengakses & Memperoleh Salinan Data',
                  body:
                      'Anda berhak meminta salinan data riwayat rekam medis SOAP, riwayat skrining foto, dan log '
                      'kepatuhan obat Anda dalam format terstruktur yang dapat dibaca mesin.',
                ),
                _RightItem(
                  number: '02',
                  title: 'Hak Memperbaiki & Memperbarui Data',
                  body:
                      'Anda berhak memperbarui informasi profil, alergi obat, dan kontak darurat (ICE) kapan pun terjadi '
                      'perubahan kondisi fisik.',
                ),
                _RightItem(
                  number: '03',
                  title: 'Hak Menarik Kembali Persetujuan',
                  body:
                      'Anda berhak menarik persetujuan pemrosesan data kesehatan melalui menu Pengaturan Privasi di '
                      'dalam aplikasi tanpa dikenakan biaya atau penalti.',
                ),
              ],
            ),
            const SizedBox(height: 24),
            const LegalSection(
              title: '3. Penghapusan Akun Berjenjang',
              children: [
                LegalParagraph(
                  'HEALTY menerapkan mekanisme pemusnahan data otomatis 4 tahap berjenjang ketika Anda mengajukan '
                  'permohonan hapus akun:',
                ),
                LegalInfoCard(
                  title: 'Pemusnahan Berkas Scan',
                  body:
                      'Seluruh file citra hasil scan (LabScan, foto lesi kulit DermaScan, dan WoundScan) dimusnahkan '
                      'secara permanen dari server bucket terenkripsi.',
                  icon: Icons.delete_outline_rounded,
                  accent: AppColors.triageRed,
                ),
                LegalInfoCard(
                  title: 'Pemusnahan Rekam Medis SOAP',
                  body:
                      'Seluruh transkrip konsultasi triase chatbot, ringkasan rekam medis elektronik SOAP, dan jadwal '
                      'pengingat obat dihapus permanen dari PostgreSQL.',
                  icon: Icons.description_outlined,
                  accent: AppColors.navy600,
                ),
              ],
            ),
            const SizedBox(height: 24),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                color: const Color(0xFFF1F5F9),
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Petugas Perlindungan Data (Data Protection Officer)',
                    style: AppTypography.bodyMedium.copyWith(
                      color: AppColors.navy800,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    'Untuk menyampaikan pertanyaan, permohonan ekspor data, atau pengaduan pelanggaran privasi data, '
                    'Anda dapat menghubungi tim legal dan kepatuhan privasi kami melalui email: '
                    'privasi@bantusehat.id atau melalui menu Pengaturan di aplikasi.',
                    style: AppTypography.caption.copyWith(
                      color: AppColors.textMuted,
                      height: 1.5,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// Satu butir hak subjek data: nomor kotak + judul tebal + penjelasan.
class _RightItem extends StatelessWidget {
  final String number;
  final String title;
  final String body;

  const _RightItem({
    required this.number,
    required this.title,
    required this.body,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 28,
            height: 28,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: const Color(0xFFE0F2FE),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Text(
              number,
              style: const TextStyle(
                color: Color(0xFF0369A1),
                fontSize: 11,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: AppTypography.bodyMedium.copyWith(
                    color: AppColors.navy800,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  body,
                  style: AppTypography.caption.copyWith(
                    color: AppColors.textMuted,
                    height: 1.5,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

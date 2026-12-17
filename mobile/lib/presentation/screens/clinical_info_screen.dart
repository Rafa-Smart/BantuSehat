import 'package:flutter/material.dart';

import 'guide_screen.dart';
import 'medical_disclaimer_screen.dart';
import 'privacy_policy_screen.dart';
import '../widgets/healty_app_bar.dart';

class ClinicalInfoScreen extends StatefulWidget {
  const ClinicalInfoScreen({super.key});

  @override
  State<ClinicalInfoScreen> createState() => _ClinicalInfoScreenState();
}

class _ClinicalInfoScreenState extends State<ClinicalInfoScreen> {
  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: HealtyAppBar(title: const Text('Panduan dan privasi')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const GuideScreen(),
                    ),
                  ),
                  icon: const Icon(Icons.menu_book_rounded),
                  label: const Text('Buka Panduan Lengkap'),
                ),
                OutlinedButton.icon(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const MedicalDisclaimerScreen(),
                    ),
                  ),
                  icon: const Icon(Icons.gavel_rounded),
                  label: const Text('Disclaimer Medis Lengkap'),
                ),
                OutlinedButton.icon(
                  onPressed: () => Navigator.of(context).push(
                    MaterialPageRoute<void>(
                      builder: (_) => const PrivacyPolicyScreen(),
                    ),
                  ),
                  icon: const Icon(Icons.privacy_tip_outlined),
                  label: const Text('Kebijakan Privasi Lengkap'),
                ),
              ],
            ),
          ),
          Expanded(child: _buildContent(context)),
        ],
      ),
    );
  }

  Widget _buildContent(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(16.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildSection(
            'Panduan Penggunaan',
            '''
Aplikasi BantuSehat MediCore AI memberikan layanan triase klinis berbasis kecerdasan buatan yang membantu Anda menentukan tingkat kegawatan gejala yang Anda alami sebelum berkonsultasi dengan tenaga medis profesional.

Fitur utama:
• Evaluasi triase deterministik dengan lebih dari 50 keluhan klinis
• Wawancara klinis dengan AI yang didukung oleh sumber klinis resmi
• Riwayat konsultasi yang terintegrasi dan terstruktur (SOAP)
• Panduan lokasi fasilitas kesehatan terdekat (faskes)
• Pengingat jadwal minum obat
• Pemeriksaan laboratorium, dermatologi, dan luka digital
• Penyimpanan rekam medis elektronik yang aman

Cara penggunaan:
1. Pilih opsi "Mulai Skrining Mandiri" di beranda
2. Pilih keluhan yang sesuai dengan gejala Anda
3. Dapatkan hasil skrining dengan tingkat kegawatan (Hijau/Kuning/Merah)
4. Untuk hasil Merah atau Kuning, klik "Konsultasikan Hasil Ini ke Dokter AI"
5. Ikuti wawancara klinis dengan AI untuk mendapatkan rekomendasi lanjut
6. Simpan riwayat konsultasi Anda di bagian "Riwayat" untuk tinjauan oleh dokter

Aplikasi ini merupakan alat bantu dan TIDAK menggantikan konsultasi langsung dengan tenaga medis profesional. Segera cari bantuan medis darurat jika Anda mengalami gejala yang mengancam jiwa (paru-paru membiru, sesak napas berat, nyeri dada mendadak, atau kehilangan kesadaran).''',
          ),
          const SizedBox(height: 24),
          _buildSection(
            'Kebijakan Privasi (UU PDP No. 27/2022)',
            '''
Sesuai dengan Undang-Undang Republik Indonesia Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP), kami menjamin hak-hak berikut:

Hak Akses & Kebenaran:
• Anda berhak mengakses data pribadi Anda yang kami simpan
• Anda dapat memperbarui atau memperbaiki data yang tidak akurat
• Anda dapat menghapus data pribadi Anda kapan saja (hak untuk dilupakan)

Hak Portabilitas:
• Anda dapat meminta salinan data pribadi Anda dalam format yang terstruktur, umum digunakan, dan dapat dibaca mesin
• Anda dapat mentransfer data pribadi Anda ke organisasi lain

Hak Banding:
• Anda memiliki hak untuk mengajukan keluhan jika Anda yakin kami memproses data pribadi Anda secara melanggar hukum

Perlindungan Data:
• Data kesehatan Anda (riwayat konsultasi, hasil skrining, resep obat) dienkripsi dan disimpan dengan keamanan tinggi
• Akses terbatas hanya pada staf medis yang berwenang
• Kami tidak membagikan data Anda kepada pihak ketiga tanpa persetujuan eksplisit
• Kami menerapkan enkripsi end-to-end untuk komunikasi antara aplikasi dan backend

Haknya Untuk Menolak:
• Anda dapat menolak pemrosesan data pribadi Anda untuk tujuan pemasaran langsung
• Anda dapat membatasi pemrosesan data untuk tujuan penelitian

Pelanggaran Data:
• Kami wajib melaporkan pelanggaran keamanan yang mempengaruhi data pribadi kepada otoritas berwenang dan subjek data dalam waktu 72 jam
• Kami memiliki prosedur untuk mengurangi dampak pelanggaran data

Jika Anda memiliki pertanyaan tentang kebijakan privasi kami atau ingin menggunakan hak-hak Anda, silakan hubungi kami melalui aplikasi atau email: privasi@bantusehat.id

Informasi lebih lanjut tentang UU PDP dapat diakses di: https://www.kejaksaan.go.id/new/view/informasi-peraturan/peraturan-uu/uu-no-27-tahun-2022-tentang-perlindungan-data-pribadi/''',
          ),
          const SizedBox(height: 24),
          _buildSection(
            'Disclaimer Medis',
            '''
Pemberitahuan Penting:

Sifat Aplikasi:
BantuSehat MediCore AI adalah aplikasi skrining klinis dan konsultasi berbasis kecerdasan buatan. Aplikasi ini memberikan rekomendasi untuk membantu pengguna menentukan kebutuhan akan layanan medis profesional. Namun, aplikasi ini TIDAK dapat menggantikan konsultasi medis langsung.

Keterbatasan:
• Hasil skrining klinis memiliki tingkat akurasi tertentu dan dapat mengalami kesalahan
• Prediksi tingkat kegawatan didasarkan pada algoritma deterministik yang memiliki keterbatasan
• Interaksi dengan AI didasarkan pada pembelajaran mesin yang mungkin tidak mencakup semua kondisi medis
• Rekomendasi ini tidak menggantikan penilaian klinis oleh profesional medis yang berkualitas

Tanggung Jawab Pengguna:
• Hasil skrining harus dikonsultasikan dengan profesional medis sebelum mengambil tindakan apa pun
• Segera cari bantuan medis darurat untuk kondisi yang mengancam jiwa
• Simpan dan bagikan hasil konsultasi dengan dokter Anda untuk perawatan yang optimal
• Jangan menghentikan pengobatan yang diresepkan tanpa berkonsultasi dengan dokter yang meresepkannya

Tanggung Jawab Kami:
• Kami berkomitmen untuk menyediakan teknologi medis yang akurat dan dapat diandalkan
• Kami menggunakan sumber klinis dan protokol berdasarkan pedoman medis yang diakui
• Kami secara terus-menerus memperbarui model kami berdasarkan bukti medis terbaru
• Kami melindungi data pribadi Anda sesuai dengan standar keamanan yang ketat

Rekomendasi Medis:
• Untuk kondisi darurat, segera hubungi layanan darurat (112/119)
• Untuk kondisi mendesak, kunjungi unit gawat darurat terdekat
• Untuk perawatan rutin, buat janji dengan dokter umum atau spesialis
• Untuk skrining kesehatan preventif, pertimbangkan pemeriksaan medis berkala

Verifikasi Medis:
Kami bekerja sama dengan dokter dan profesional medis bersertifikat untuk memverifikasi konten dan protokol skrining. Versi terbaru aplikasi kami telah melalui tinjauan medis ahli.

Kontak Darurat:
Jika Anda mengalami kondisi yang mengancam jiwa atau segera memerlukan perawatan medis, segera hubungi layanan darurat atau pergi ke unit gawat darurat terdekat. Jangan mengandalkan aplikasi ini sebagai satu-satunya sumber informasi medis.

Kontak Kami:
Jika Anda memiliki pertanyaan tentang disclaimer ini atau saran medis yang diberikan oleh aplikasi, silakan hubungi tim dukungan kami melalui aplikasi atau email: support@healty.co.id''',
          ),
        ],
      ),
    );
  }

  Widget _buildSection(String title, String content) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Theme.of(context).colorScheme.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: Theme.of(context).colorScheme.outline.withValues(alpha: 0.2),
          width: 1,
        ),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.05),
            blurRadius: 8,
            offset: const Offset(0, 2),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
              fontWeight: FontWeight.bold,
              color: Theme.of(context).colorScheme.primary,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            content,
            style: Theme.of(context).textTheme.bodyMedium?.copyWith(
              height: 1.5,
              color: Theme.of(context).colorScheme.onSurface,
            ),
          ),
        ],
      ),
    );
  }
}

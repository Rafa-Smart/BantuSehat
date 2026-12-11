/// Isi halaman Panduan (port `web/src/app/panduan/page.tsx`).
/// Teks disalin huruf per huruf; paritas judul dijaga oleh `contracts/parity/panduan`.
class GuideItem {
  const GuideItem({
    required this.title,
    required this.body,
    this.tag,
    this.calloutLabel,
    this.calloutText,
  });

  final String title;
  final String body;

  /// Label kecil di atas judul (mis. "PRIORITAS 1") atau subjudul modul.
  final String? tag;
  final String? calloutLabel;
  final String? calloutText;
}

class GuideSection {
  const GuideSection({
    required this.title,
    this.eyebrow,
    this.intro,
    this.items = const [],
  });

  final String title;
  final String? eyebrow;
  final String? intro;
  final List<GuideItem> items;
}

const guideEyebrow = 'Pusat Panduan & Edukasi Klinis';
const guideTitle = 'Panduan Penggunaan BantuSehat';
const guideIntro =
    'Pelajari langkah praktis penggunaan 6 modul klinis, standar pengambilan foto scanner medis '
    '(LabScan, DermaScan, WoundScan), serta pemahaman kode warna triase kegawatdaruratan '
    'berbasis KMK No. HK.01.07/MENKES/1186/2022.';

const guideSections = <GuideSection>[
  GuideSection(
    eyebrow: 'Klasifikasi Medis Standar KMK 1186/2022',
    title: 'Arti Kode Warna Triase',
    intro: 'Setiap hasil analisis triase HEALTY mengkategorikan kondisi pasien ke dalam 3 tingkatan prioritas kegawatan klinis:',
    items: [
      GuideItem(
        tag: 'PRIORITAS 1',
        title: 'Merah (Kritis - Prioritas 1)',
        body: 'Kondisi yang mengancam nyawa atau fungsi organ vital. Pasien membutuhkan penanganan medis segera tanpa penundaan.',
        calloutLabel: 'Tanda Bahaya:',
        calloutText: 'Sesak napas berat, nyeri dada kiri tembus ke belakang, penurunan kesadaran, perdarahan masif, kejang aktif.',
      ),
      GuideItem(
        tag: 'PRIORITAS 2',
        title: 'Kuning (Observasi - Prioritas 2)',
        body: 'Kondisi darurat yang berpotensi memburuk bila tidak ditangani dalam beberapa jam. Pasien memerlukan observasi klinis di faskes primer.',
        calloutLabel: 'Contoh:',
        calloutText: 'Demam tinggi lebih dari 3 hari, dehidrasi sedang dengan muntah berkepanjangan, nyeri perut akut, patah tulang tertutup.',
      ),
      GuideItem(
        tag: 'PRIORITAS 3',
        title: 'Hijau (Ringan - Prioritas 3)',
        body: 'Kondisi non-urgent yang dapat ditangani dengan edukasi mandiri, perawatan di rumah, dan terapi suportif obat bebas resmi BPOM.',
        calloutLabel: 'Contoh:',
        calloutText: 'Batuk pilek biasa tanpa sesak napas, luka lecet ringan terkelupas, dermatitis kontak ringan, dispepsia ringan.',
      ),
    ],
  ),
  GuideSection(
    eyebrow: 'Eksplorasi Lengkap',
    title: 'Panduan 6 Modul Fitur',
    intro: 'Pelajari cara memanfaatkan seluruh kemampuan kecerdasan buatan HEALTY untuk kebutuhan Anda:',
    items: [
      GuideItem(
        tag: 'Konsultasi Interaktif 24/7',
        title: 'Triase & Chatbot',
        body: 'Ceritakan keluhan fisik Anda secara mendetail. AI mengevaluasi gejala berdasarkan panduan praktik klinis KMK 1186, menanyakan tanda bahaya penyerta, dan menghasilkan tingkat urgensi beserta anjuran tindakan awal.',
      ),
      GuideItem(
        tag: 'Normalisasi Hasil Laboratorium',
        title: 'LabScan LOINC',
        body: 'Unggah berkas PDF atau foto lembar tes lab Anda. Mesin OCR MarkItDown mengekstrak parameter darah rutin, kolesterol, glukosa, lalu menormalkannya ke standar baku LOINC Kemenkes RI dengan tanda indikator Tinggi/Normal/Rendah.',
      ),
      GuideItem(
        tag: 'Skrining Visual Lesi & Grad-CAM',
        title: 'DermaScan Kulit',
        body: 'Ambil foto lesi kulit atau tahi lalat yang dicurigai. Model CNN mengestimasi kelas risiko dan menampilkan peta aktivasi Grad-CAM untuk menunjukkan area fokus analisis visual sebelum Anda berkonsultasi ke dokter spesialis kulit.',
      ),
      GuideItem(
        tag: 'Analisis Kondisi Luka & Panduan P3K',
        title: 'WoundScan Evaluasi Luka',
        body: 'Pindai foto luka bakar, luka robek, atau luka tusuk. Sistem menilai estimasi luas dan tanda infeksi sekunder, lalu memberikan panduan pertolongan pertama (P3K) medis yang tepat guna mencegah komplikasi.',
      ),
      GuideItem(
        tag: 'Navigasi Spasial & Katalog NIE Resmi',
        title: 'Radar Faskes & Apotek BPOM',
        body: 'Temukan puskesmas, klinik, dan apotek terdekat via OpenStreetMap. Cari nama obat untuk memeriksa nomor izin edar (NIE), kandungan aktif, dan dosis lazim dari basis data resmi BPOM PIONAS Republik Indonesia.',
      ),
      GuideItem(
        tag: 'Rekam Medis Permenkes 24/2022 & Alarm',
        title: 'SOAP & Pengingat Obat',
        body: 'Setiap sesi konsultasi otomatis tersusun menjadi lembar SOAP (Subjective, Objective, Assessment, Plan) yang dapat dicetak atau diekspor ke PDF. Pasien dapat langsung menjadwalkan alarm minum obat harian untuk menjaga kepatuhan terapi.',
      ),
    ],
  ),
  GuideSection(
    eyebrow: 'Optimalisasi Akurasi AI',
    title: 'Tips Pengambilan Foto Scanner',
    intro: 'Kualitas citra sangat menentukan ketepatan ekstraksi OCR dan klasifikasi citra medis:',
    items: [
      GuideItem(
        title: 'LabScan: Hindari Pantulan Kilau',
        body: 'Letakkan lembar hasil lab di atas permukaan rata dan datar. Jangan gunakan lampu kilat (flash) langsung yang menyebabkan pantulan cahaya (glare). Pastikan seluruh kolom parameter, angka rujukan, dan satuan terlihat tajam tanpa blur.',
      ),
      GuideItem(
        title: 'DermaScan: Jarak 10-15 cm',
        body: 'Posisikan lensa kamera sejajar tegak lurus dengan lesi kulit pada jarak ideal 10–15 cm. Gunakan cahaya matahari alami atau ruangan yang terang. Hindari bayangan tangan atau perangkat menutupi lesi yang sedang difoto.',
      ),
      GuideItem(
        title: 'WoundScan: Pencahayaan Terang',
        body: 'Buka perban atau kain penutup luka sejenak sebelum mengambil foto. Pastikan pencahayaan terang merata sehingga tepi luka, kedalaman dasar luka, dan warna eksudat terlihat jelas oleh model deteksi klinis.',
      ),
    ],
  ),
  GuideSection(
    title: 'Darurat Medis?',
    intro:
        'Jika Anda atau orang di sekitar mengalami nyeri dada hebat, sesak napas berat, hilang kesadaran, '
        'atau perdarahan tak terkendali, jangan menunggu hasil analisis aplikasi. '
        'Segera hubungi nomor gawat darurat nasional:',
  ),
];

/// Judul h2/h3 berurutan, sama dengan yang diambil tes web dari sumber halaman.
List<String> guideHeadings() => [
  for (final s in guideSections) ...[s.title, for (final i in s.items) i.title],
];

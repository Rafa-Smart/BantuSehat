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

const guideEyebrow = 'Pusat Panduan & Edukasi Kesehatan';
const guideTitle = 'Panduan Penggunaan BantuSehat';
const guideIntro =
    'Langkah praktis memakai 6 fitur utama, tips memotret untuk pemindai '
    '(hasil lab, kulit, dan luka), serta arti warna tingkat darurat sesuai '
    'standar Kemenkes (KMK No. HK.01.07/MENKES/1186/2022).';

const guideSections = <GuideSection>[
  GuideSection(
    eyebrow: 'Mengacu pada standar Kemenkes (KMK 1186/2022)',
    title: 'Arti Warna Tingkat Darurat (Triase)',
    intro: 'Saat Anda menceritakan keluhan, BantuSehat menandai seberapa mendesak kondisi Anda dengan salah satu dari 3 warna berikut:',
    items: [
      GuideItem(
        tag: 'PRIORITAS 1',
        title: 'Merah: Darurat, Segera Ditangani',
        body: 'Kondisi yang bisa mengancam nyawa atau organ penting. Perlu pertolongan medis saat itu juga, jangan ditunda.',
        calloutLabel: 'Tanda Bahaya:',
        calloutText: 'Sesak napas berat, nyeri dada kiri yang menjalar ke punggung, pingsan atau sulit dibangunkan, perdarahan hebat, kejang.',
      ),
      GuideItem(
        tag: 'PRIORITAS 2',
        title: 'Kuning: Perlu Diperiksa dalam Beberapa Jam',
        body: 'Kondisi yang bisa memburuk bila tidak ditangani dalam beberapa jam. Sebaiknya segera diperiksa di puskesmas atau klinik.',
        calloutLabel: 'Contoh:',
        calloutText: 'Demam tinggi lebih dari 3 hari, kurang cairan (dehidrasi) dengan muntah terus-menerus, sakit perut mendadak dan hebat, dugaan patah tulang tanpa luka terbuka.',
      ),
      GuideItem(
        tag: 'PRIORITAS 3',
        title: 'Hijau: Ringan, Bisa Dirawat di Rumah',
        body: 'Kondisi yang tidak mendesak. Biasanya cukup dirawat di rumah, mengikuti saran perawatan, dan memakai obat bebas yang terdaftar di BPOM.',
        calloutLabel: 'Contoh:',
        calloutText: 'Batuk pilek biasa tanpa sesak napas, luka lecet ringan, ruam atau gatal ringan karena iritasi (dermatitis kontak), maag ringan.',
      ),
    ],
  ),
  GuideSection(
    eyebrow: 'Kenali Fiturnya',
    title: 'Cara Memakai 6 Fitur Utama',
    intro:
        'Berikut cara memakai setiap fitur BantuSehat sesuai kebutuhan Anda:',
    items: [
      GuideItem(
        tag: 'Bisa dipakai kapan saja, 24 jam',
        title: 'Chat AI & Tingkat Darurat',
        body: 'Ceritakan keluhan Anda selengkap mungkin. AI menilai gejala berdasarkan panduan Kemenkes (KMK 1186), menanyakan tanda bahaya yang mungkin menyertai, lalu memberi tahu seberapa mendesak kondisi Anda beserta saran langkah awal.',
      ),
      GuideItem(
        tag: 'Penjelasan hasil laboratorium',
        title: 'Baca Hasil Lab (LabScan)',
        body: 'Unggah PDF atau foto lembar hasil lab Anda. Aplikasi membaca angka seperti darah rutin, kolesterol, dan gula darah, lalu menandai mana yang Tinggi, Normal, atau Rendah menurut standar yang dipakai Kemenkes (LOINC).',
      ),
      GuideItem(
        tag: 'Cek awal bercak dan tahi lalat',
        title: 'Cek Kulit (DermaScan)',
        body: 'Foto bercak kulit atau tahi lalat yang Anda khawatirkan. AI memperkirakan tingkat risikonya dan menandai bagian foto yang paling diperhatikan, sebagai bekal sebelum Anda berkonsultasi ke dokter kulit.',
      ),
      GuideItem(
        tag: 'Penilaian luka & pertolongan pertama',
        title: 'Cek Luka (WoundScan)',
        body: 'Foto luka bakar, luka robek, atau luka tusuk. Aplikasi memperkirakan luas luka dan tanda infeksi, lalu memberi panduan pertolongan pertama (P3K) agar luka tidak bertambah parah.',
      ),
      GuideItem(
        tag: 'Peta lokasi & cek obat resmi',
        title: 'Cari Puskesmas, Apotek & Obat (Radar)',
        body: 'Temukan puskesmas, klinik, dan apotek terdekat di peta (OpenStreetMap). Cari nama obat untuk melihat nomor izin edar (NIE), kandungan, dan dosis umumnya dari data resmi BPOM.',
      ),
      GuideItem(
        tag: 'Catatan sesuai Permenkes 24/2022 & alarm obat',
        title: 'Catatan Pemeriksaan & Pengingat Obat',
        body: 'Setiap konsultasi otomatis dirangkum menjadi catatan pemeriksaan (SOAP: keluhan, hasil periksa, penilaian, rencana) yang bisa dicetak atau disimpan sebagai PDF. Anda juga bisa langsung memasang alarm minum obat agar pengobatan tidak terlewat.',
      ),
    ],
  ),
  GuideSection(
    eyebrow: 'Agar hasil lebih akurat',
    title: 'Tips Memotret untuk Pemindai',
    intro: 'Foto yang jelas membuat aplikasi lebih tepat membaca dan menilai gambar:',
    items: [
      GuideItem(
        title: 'Hasil Lab: Hindari Pantulan Cahaya',
        body: 'Letakkan lembar hasil lab di permukaan yang rata. Jangan pakai lampu kilat (flash) karena menimbulkan pantulan cahaya. Pastikan semua nama pemeriksaan, angka, nilai normal, dan satuan terlihat tajam, tidak buram.',
      ),
      GuideItem(
        title: 'Kulit: Jarak 10-15 cm',
        body: 'Arahkan kamera lurus menghadap bagian kulit, dengan jarak sekitar 10–15 cm. Gunakan cahaya matahari atau ruangan yang terang, dan jangan sampai bayangan tangan atau ponsel menutupi bagian yang difoto.',
      ),
      GuideItem(
        title: 'Luka: Gunakan Cahaya Terang',
        body: 'Buka perban atau kain penutup luka sebentar sebelum memotret. Pastikan cahaya terang dan merata agar tepi luka, kedalaman luka, dan warna cairan luka terlihat jelas.',
      ),
    ],
  ),
  GuideSection(
    title: 'Darurat Medis?',
    intro:
        'Jika Anda atau orang di dekat Anda mengalami nyeri dada hebat, sesak napas berat, pingsan, '
        'atau perdarahan yang tidak berhenti, jangan menunggu hasil dari aplikasi. '
        'Segera hubungi nomor darurat nasional:',
  ),
];

/// Judul h2/h3 berurutan, sama dengan yang diambil tes web dari sumber halaman.
List<String> guideHeadings() => [
  for (final s in guideSections) ...[s.title, for (final i in s.items) i.title],
];

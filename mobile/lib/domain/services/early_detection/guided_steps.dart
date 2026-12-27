/// Alur tes per mata/tangan yang dijalankan sistem: panduan → siap kanan → kanan → siap kiri → kiri → hasil.
/// Isi murni data dan fungsi kecil; sama dengan web `guided-steps.ts`.
enum GuidedSide { right, left }

enum GuidedKind { eye, hand }

enum GuidedPhase { intro, readyRight, right, readyLeft, left, done }

enum GuidedTestId { amsler, jaeger, duochrome, astigmatism, spiral }

GuidedPhase nextPhase(GuidedPhase p) =>
    GuidedPhase.values[(p.index + 1).clamp(0, GuidedPhase.values.length - 1)];

GuidedSide? phaseSide(GuidedPhase p) => switch (p) {
  GuidedPhase.readyRight || GuidedPhase.right => GuidedSide.right,
  GuidedPhase.readyLeft || GuidedPhase.left => GuidedSide.left,
  _ => null,
};

bool isReadyPhase(GuidedPhase p) =>
    p == GuidedPhase.readyRight || p == GuidedPhase.readyLeft;

/// Urutan bulat di penanda kemajuan: 0 panduan, 1 kanan, 2 kiri, 3 hasil.
int progressIndex(GuidedPhase p) {
  if (p == GuidedPhase.intro) return 0;
  if (p == GuidedPhase.done) return 3;
  return phaseSide(p) == GuidedSide.right ? 1 : 2;
}

List<String> progressLabels(GuidedKind kind) => kind == GuidedKind.eye
    ? const ['Panduan', 'Mata kanan', 'Mata kiri', 'Hasil']
    : const ['Panduan', 'Tangan kanan', 'Tangan kiri', 'Hasil'];

class GateCopy {
  const GateCopy({
    required this.counter,
    required this.heading,
    required this.instruction,
    required this.button,
  });

  final String counter;
  final String heading;
  final String instruction;
  final String button;
}

GateCopy gateCopy(GuidedKind kind, GuidedSide side) {
  final right = side == GuidedSide.right;
  final counter = 'Langkah ${right ? 1 : 2} dari 2';
  if (kind == GuidedKind.eye) {
    return GateCopy(
      counter: counter,
      heading: right ? 'Tes mata kanan' : 'Tes mata kiri',
      instruction: right
          ? 'Tutup mata kiri dengan telapak tangan (tanpa menekan bola mata). Mata kanan tetap terbuka.'
          : 'Tutup mata kanan dengan telapak tangan (tanpa menekan bola mata). Mata kiri tetap terbuka.',
      button: right ? 'Siap, mulai mata kanan' : 'Siap, mulai mata kiri',
    );
  }
  return GateCopy(
    counter: counter,
    heading: right ? 'Tes tangan kanan' : 'Tes tangan kiri',
    instruction: right
        ? 'Gunakan tangan kanan untuk menggambar. Tangan kiri diistirahatkan dan tidak dipakai menahan.'
        : 'Sekarang gunakan tangan kiri untuk menggambar. Tangan kanan diistirahatkan.',
    button: right ? 'Siap, mulai tangan kanan' : 'Siap, mulai tangan kiri',
  );
}

class GuidedBrief {
  const GuidedBrief({
    required this.kind,
    required this.position,
    required this.actions,
    required this.why,
  });

  final GuidedKind kind;

  /// Posisi atau jarak yang dianjurkan.
  final String position;

  /// Yang dilakukan pengguna pada langkah ini, berurutan.
  final List<String> actions;

  /// Mengapa tes dan urutan ini dilakukan.
  final String why;
}

const guidedBriefs = <GuidedTestId, GuidedBrief>{
  GuidedTestId.amsler: GuidedBrief(
    kind: GuidedKind.eye,
    position: 'Duduk sekitar 30 cm dari layar, pakai kacamata baca bila biasa memakainya.',
    actions: [
      'Tatap titik di tengah kisi dan jangan melirik ke tepi.',
      'Sambil tetap menatap titik, perhatikan apakah ada garis yang bengkok, putus, atau kotak yang kabur atau hilang.',
      'Pilih jenis keluhan, lalu ketuk kotak di area itu. Bila semua garis lurus dan rata, tidak perlu menandai apa pun.',
      'Tekan tombol selesai di bawah kisi.',
    ],
    why: 'Garis bengkok atau bagian kosong di tengah bisa menjadi tanda gangguan makula, bagian retina untuk membaca dan mengenali wajah. Tiap mata dites sendiri karena mata yang sehat sering menutupi kelainan pada mata satunya.',
  ),
  GuidedTestId.jaeger: GuidedBrief(
    kind: GuidedKind.eye,
    position: 'Layar sekitar 40 cm dari mata, pakai kacamata baca bila biasa memakainya.',
    actions: [
      'Baca kalimat yang tampil.',
      'Pilih satu kata yang benar-benar ada di kalimat itu, supaya terbukti Anda membacanya.',
      'Ukuran huruf makin kecil di setiap soal. Bila terlalu kecil, tekan "Tidak terbaca".',
    ],
    why: 'Sulit membaca tulisan kecil dari jarak dekat, terutama di usia 40-an ke atas, sering menjadi tanda mata plus (presbiopia) yang bisa dibantu kacamata baca. Tiap mata dites sendiri untuk membandingkan keduanya.',
  ),
  GuidedTestId.duochrome: GuidedBrief(
    kind: GuidedKind.eye,
    position:
        'Duduk sekitar 1 meter dari layar, pakai kacamata yang biasa dipakai.',
    actions: [
      'Lihat dua kotak berisi huruf E, satu merah dan satu hijau.',
      'Putuskan huruf di sisi mana yang tampak lebih hitam dan tajam.',
      'Tekan jawabannya. Posisi merah dan hijau ditukar otomatis; ada 3 soal per mata.',
    ],
    why: 'Pada kacamata yang pas, huruf di sisi merah dan hijau tampak sama jelas. Bila satu sisi selalu lebih jelas, ukuran kacamata mungkin kurang tepat. Tes ini hanya petunjuk, bukan pengganti ukur kacamata.',
  ),
  GuidedTestId.astigmatism: GuidedBrief(
    kind: GuidedKind.eye,
    position:
        'Duduk sekitar 40–50 cm dari layar, pakai kacamata yang biasa dipakai.',
    actions: [
      'Tatap titik di tengah pola garis yang memancar seperti jari-jari roda.',
      'Perhatikan apakah ada garis yang tampak lebih gelap atau tegas daripada garis lain.',
      'Ketuk garis itu atau angka jamnya. Bila semuanya sama, pilih "Semua garis sama tegas".',
      'Tekan tombol lanjut.',
    ],
    why: 'Pada mata silinder (astigmatisme), garis pada arah tertentu tampak lebih jelas daripada arah lain. Tes ini hanya petunjuk awal dan tidak menghitung ukuran kacamata.',
  ),
  GuidedTestId.spiral: GuidedBrief(
    kind: GuidedKind.hand,
    position: 'Duduk tegak, siku bertumpu di meja, layar rata di depan Anda.',
    actions: [
      'Letakkan ujung jari atau pena layar di tengah pola.',
      'Gambar spiral dari tengah ke luar dalam satu tarikan, perlahan dan halus.',
      'Jangan mengangkat jari di tengah gambar. Bila gagal, tekan "Ulangi gambar".',
      'Tekan "Analisis & simpan".',
    ],
    why: 'Getaran tangan terlihat jelas pada garis spiral yang bergelombang. Kedua tangan dibandingkan untuk melihat apakah ada beda kanan dan kiri.',
  ),
};

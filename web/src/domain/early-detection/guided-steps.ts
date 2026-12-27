/**
 * Alur tes per mata/tangan yang dijalankan sistem: panduan → siap kanan → kanan → siap kiri → kiri → hasil.
 * Isi murni data dan fungsi kecil; sama dengan mobile `guided_steps.dart`.
 */
export type GuidedSide = 'right' | 'left';
export type GuidedKind = 'eye' | 'hand';
export type GuidedPhase = 'intro' | 'ready-right' | 'right' | 'ready-left' | 'left' | 'done';
export type GuidedTestId = 'amsler' | 'jaeger' | 'duochrome' | 'astigmatism' | 'spiral';

const ORDER: readonly GuidedPhase[] = ['intro', 'ready-right', 'right', 'ready-left', 'left', 'done'];

export const nextPhase = (phase: GuidedPhase): GuidedPhase => ORDER[Math.min(ORDER.indexOf(phase) + 1, ORDER.length - 1)]!;

export function phaseSide(phase: GuidedPhase): GuidedSide | null {
  if (phase === 'ready-right' || phase === 'right') return 'right';
  if (phase === 'ready-left' || phase === 'left') return 'left';
  return null;
}

export const isReadyPhase = (phase: GuidedPhase): boolean => phase === 'ready-right' || phase === 'ready-left';

/** Urutan bulat di penanda kemajuan: 0 panduan, 1 kanan, 2 kiri, 3 hasil. */
export function progressIndex(phase: GuidedPhase): number {
  if (phase === 'intro') return 0;
  if (phase === 'done') return 3;
  return phaseSide(phase) === 'right' ? 1 : 2;
}

export function progressLabels(kind: GuidedKind): readonly string[] {
  return kind === 'eye' ? ['Panduan', 'Mata kanan', 'Mata kiri', 'Hasil'] : ['Panduan', 'Tangan kanan', 'Tangan kiri', 'Hasil'];
}

export interface GateCopy {
  readonly counter: string;
  readonly heading: string;
  readonly instruction: string;
  readonly button: string;
}

export function gateCopy(kind: GuidedKind, side: GuidedSide): GateCopy {
  const right = side === 'right';
  const n = right ? 1 : 2;
  if (kind === 'eye') {
    return {
      counter: `Langkah ${n} dari 2`,
      heading: right ? 'Tes mata kanan' : 'Tes mata kiri',
      instruction: right
        ? 'Tutup mata kiri dengan telapak tangan (tanpa menekan bola mata). Mata kanan tetap terbuka.'
        : 'Tutup mata kanan dengan telapak tangan (tanpa menekan bola mata). Mata kiri tetap terbuka.',
      button: right ? 'Siap, mulai mata kanan' : 'Siap, mulai mata kiri',
    };
  }
  return {
    counter: `Langkah ${n} dari 2`,
    heading: right ? 'Tes tangan kanan' : 'Tes tangan kiri',
    instruction: right
      ? 'Gunakan tangan kanan untuk menggambar. Tangan kiri diistirahatkan dan tidak dipakai menahan.'
      : 'Sekarang gunakan tangan kiri untuk menggambar. Tangan kanan diistirahatkan.',
    button: right ? 'Siap, mulai tangan kanan' : 'Siap, mulai tangan kiri',
  };
}

export interface GuidedBrief {
  readonly kind: GuidedKind;
  /** Posisi atau jarak yang dianjurkan. */
  readonly position: string;
  /** Yang dilakukan pengguna pada langkah ini, berurutan. */
  readonly actions: readonly string[];
  /** Mengapa tes dan urutan ini dilakukan. */
  readonly why: string;
}

export const GUIDED_BRIEFS: Record<GuidedTestId, GuidedBrief> = {
  amsler: {
    kind: 'eye',
    position: 'Duduk sekitar 30 cm dari layar, pakai kacamata baca bila biasa memakainya.',
    actions: [
      'Tatap titik di tengah kisi dan jangan melirik ke tepi.',
      'Sambil tetap menatap titik, perhatikan apakah ada garis yang bengkok, putus, atau kotak yang kabur atau hilang.',
      'Pilih jenis keluhan, lalu ketuk kotak di area itu. Bila semua garis lurus dan rata, tidak perlu menandai apa pun.',
      'Tekan tombol selesai di bawah kisi.',
    ],
    why: 'Garis bengkok atau bagian kosong di tengah bisa menjadi tanda gangguan makula, bagian retina untuk membaca dan mengenali wajah. Tiap mata dites sendiri karena mata yang sehat sering menutupi kelainan pada mata satunya.',
  },
  jaeger: {
    kind: 'eye',
    position: 'Layar sekitar 40 cm dari mata, pakai kacamata baca bila biasa memakainya.',
    actions: [
      'Baca kalimat yang tampil.',
      'Pilih satu kata yang benar-benar ada di kalimat itu, supaya terbukti Anda membacanya.',
      'Ukuran huruf makin kecil di setiap soal. Bila terlalu kecil, tekan "Tidak terbaca".',
    ],
    why: 'Sulit membaca tulisan kecil dari jarak dekat, terutama di usia 40-an ke atas, sering menjadi tanda mata plus (presbiopia) yang bisa dibantu kacamata baca. Tiap mata dites sendiri untuk membandingkan keduanya.',
  },
  duochrome: {
    kind: 'eye',
    position: 'Duduk sekitar 1 meter dari layar, pakai kacamata yang biasa dipakai.',
    actions: [
      'Lihat dua kotak berisi huruf E, satu merah dan satu hijau.',
      'Putuskan huruf di sisi mana yang tampak lebih hitam dan tajam.',
      'Tekan jawabannya. Posisi merah dan hijau ditukar otomatis; ada 3 soal per mata.',
    ],
    why: 'Pada kacamata yang pas, huruf di sisi merah dan hijau tampak sama jelas. Bila satu sisi selalu lebih jelas, ukuran kacamata mungkin kurang tepat. Tes ini hanya petunjuk, bukan pengganti ukur kacamata.',
  },
  astigmatism: {
    kind: 'eye',
    position: 'Duduk sekitar 40–50 cm dari layar, pakai kacamata yang biasa dipakai.',
    actions: [
      'Tatap titik di tengah pola garis yang memancar seperti jari-jari roda.',
      'Perhatikan apakah ada garis yang tampak lebih gelap atau tegas daripada garis lain.',
      'Ketuk garis itu atau angka jamnya. Bila semuanya sama, pilih "Semua garis sama tegas".',
      'Tekan tombol lanjut.',
    ],
    why: 'Pada mata silinder (astigmatisme), garis pada arah tertentu tampak lebih jelas daripada arah lain. Tes ini hanya petunjuk awal dan tidak menghitung ukuran kacamata.',
  },
  spiral: {
    kind: 'hand',
    position: 'Duduk tegak, siku bertumpu di meja, layar rata di depan Anda.',
    actions: [
      'Letakkan ujung jari atau pena layar di tengah pola.',
      'Gambar spiral dari tengah ke luar dalam satu tarikan, perlahan dan halus.',
      'Jangan mengangkat jari di tengah gambar. Bila gagal, tekan "Ulangi gambar".',
      'Tekan "Analisis & simpan".',
    ],
    why: 'Getaran tangan terlihat jelas pada garis spiral yang bergelombang. Kedua tangan dibandingkan untuk melihat apakah ada beda kanan dan kiri.',
  },
};

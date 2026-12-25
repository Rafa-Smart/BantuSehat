/** Content and destinations shared by the server-rendered feature grid and its animation. */
export const landingImages = {
  laptop: "/landing/laptop.webp",
  "kaca-pembesar": "/landing/kaca-pembesar.webp",
  "h-kaca-pembesar": "/landing/h-kaca-pembesar.webp",
  p3k: "/landing/p3k.webp",
  mencatat: "/landing/mencatat.webp",
  "h-mencatat": "/landing/h-mencatat.webp",
  berpikir: "/landing/berpikir.webp",
  "h-berpikir": "/landing/h-berpikir.webp",
  "peluk-hati": "/landing/peluk-hati.webp",
  "h-peluk-hati": "/landing/h-peluk-hati.webp",
} as const;

export const landingFeatures = [
  [
    "Chat AI",
    "Ceritakan keluhan, lihat saran dan sumbernya",
    "Tulis keluhan Anda dengan bahasa sehari-hari. Chat AI akan bertanya lebih lanjut, mencari panduan kesehatan yang sesuai, dan menampilkan sumbernya bila dipakai. Hasilnya saran awal, bukan diagnosis dokter.",
    ["Tulis keluhan dan jawab pertanyaan lanjutan", "Lihat sumber yang dipakai dalam jawaban", "Buka kembali riwayat percakapan"],
    "AI", "dengan sumber", "laptop", "#1C8CD8", "#fff", "L",
  ],
  [
    "Konsultasi video",
    "Bertemu dokter sesuai jadwal",
    "Lihat daftar dokter di Komunitas, pilih jadwal yang masih kosong, lalu ajukan konsultasi. Ruang video bisa dibuka setelah dokter menyetujui janji Anda.",
    ["Cari dokter yang sudah terverifikasi", "Ajukan jadwal konsultasi yang masih kosong", "Masuk ke ruang video setelah janji disetujui"],
    "Video", "dengan dokter", "berpikir", "#FFD66B", "#08283A", "T",
  ],
  [
    "Tes awal penyakit",
    "Wawancara terpandu sesuai keluhan",
    "Pilih topik sesuai keluhan, lalu jawab pertanyaannya satu per satu. Hasilnya membantu Anda memahami risiko dan langkah berikutnya, bukan memastikan penyakit.",
    ["Pilih topik sesuai keluhan", "Jawab pertanyaan wawancara satu per satu", "Baca hasil dan lihat riwayat tes"],
    "Tanya", "tes awal terpandu", "kaca-pembesar", "#08283A", "#fff", "S",
  ],
  [
    "Tes pancaindra",
    "Penglihatan, warna, dan pendengaran",
    "Coba tes penglihatan, tes buta warna, dan tes pendengaran di Deteksi Dini. Hasilnya perkiraan awal untuk Anda sendiri, bukan diagnosis dokter.",
    ["Cek seberapa jelas Anda melihat", "Coba tes buta warna", "Cek pendengaran dan telinga berdenging"],
    "Mata", "& pendengaran", "kaca-pembesar", "#CBE4F5", "#08283A", "S",
  ],
  [
    "Radar otomatis",
    "Cari fasilitas sekitar dengan izin GPS",
    "Jika Anda mengizinkan akses lokasi, Radar mencari puskesmas, klinik, dan apotek di sekitar Anda. Anda juga bisa mengetik nama kota atau alamat, serta mencari informasi obat.",
    ["Pakai lokasi GPS saat halaman dibuka", "Cari puskesmas, klinik, dan apotek sekitar", "Ketik lokasi sendiri bila perlu"],
    "GPS", "atau lokasi manual", "mencatat", "#fff", "#08283A", "W",
  ],
  [
    "Komunitas",
    "Posting, berdiskusi, dan temukan dokter",
    "Tulis posting di Komunitas, tambahkan foto atau video, lalu baca dan tanggapi cerita anggota lain. Daftar dokter dan jadwal konsultasi juga ada di sana.",
    ["Buat posting dengan teks, foto, atau video", "Sukai, komentari, dan simpan posting", "Lihat daftar dan jadwal dokter"],
    "Ruang", "komunitas", "peluk-hati", "#08283A", "#fff", "T",
  ],
  [
    "Pengingat obat",
    "Atur jadwal dan catat dosis",
    "Buat jadwal obat atau perawatan luka, lalu tandai setiap jadwal yang sudah dilakukan atau dilewati. Jenis pemberitahuan tergantung perangkat dan izin yang Anda berikan.",
    ["Atur satu atau beberapa jam pengingat", "Tandai sudah dilakukan atau dilewati", "Lihat seberapa rutin jadwal dijalankan"],
    "Jadwal", "obat & perawatan", "p3k", "#1C8CD8", "#fff", "T",
  ],
  [
    "Pindai kesehatan",
    "Hasil lab, kulit, atau luka",
    "Unggah hasil lab atau foto kulit dan luka untuk mendapat penjelasan awal. Baca juga batasan yang ditampilkan; hasilnya bukan diagnosis dokter.",
    ["Pilih berkas hasil lab", "Ambil atau unggah foto kulit dan luka", "Baca hasil beserta batasannya"],
    "3", "jenis analisis", "peluk-hati", "#fff", "#08283A", "S",
  ],
  [
    "Catatan pemeriksaan",
    "Buka riwayat pemeriksaan",
    "Lihat catatan pemeriksaan (SOAP) yang tersimpan di akun Anda. Catatan lama bisa dibuka lagi, disalin, atau diunduh.",
    ["Lihat keluhan, hasil periksa, penilaian, dan rencana", "Buka riwayat catatan", "Salin atau unduh catatan"],
    "Catatan", "pemeriksaan", "mencatat", "#FFD66B", "#08283A", "S",
  ],
] as const;

export const featureRoutes = [
  "/app/chat",
  "/komunitas",
  "/app/skrining",
  "/app/deteksi-dini",
  "/app/radar",
  "/komunitas",
  "/app/pengingat",
  "/app/scan",
  "/app/catatan",
] as const;

export const imageSizes = {
  laptop: [381, 460],
  p3k: [366, 460],
  "kaca-pembesar": [354, 463],
  mencatat: [352, 460],
  berpikir: [362, 460],
  "peluk-hati": [348, 470],
} as const;

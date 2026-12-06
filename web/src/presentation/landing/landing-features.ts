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
    "Chat AI Klinis RAG",
    "Ceritakan keluhan, lihat panduan dan rujukannya",
    "Tulis keluhan dengan bahasa sehari-hari. Chat AI Klinis mencari panduan klinis yang relevan saat rujukan tersedia, mengajukan pertanyaan lanjutan, dan menampilkan sumber pada jawaban yang menggunakan rujukan. Hasilnya bukan diagnosis dokter.",
    ["Tulis keluhan dan jawab pertanyaan lanjutan", "Lihat sumber rujukan saat digunakan dalam jawaban", "Buka kembali riwayat percakapan"],
    "RAG", "rujukan klinis", "laptop", "#1C8CD8", "#fff", "L",
  ],
  [
    "Konsultasi video",
    "Bertemu dokter sesuai jadwal",
    "Lihat direktori dokter di Komunitas, pilih slot yang tersedia, dan ajukan konsultasi. Ruang video dapat diakses setelah dokter mengonfirmasi janji sesuai jadwal.",
    ["Cari dokter yang disetujui admin", "Ajukan slot konsultasi yang tersedia", "Masuk ke ruang video setelah janji dikonfirmasi"],
    "Video", "dengan dokter", "berpikir", "#FFD66B", "#08283A", "T",
  ],
  [
    "Skrining penyakit",
    "Wawancara terpandu sesuai keluhan",
    "Pilih modul skrining dan jawab pertanyaan wawancara terpandu. Hasilnya membantu memahami risiko serta langkah berikutnya, bukan memastikan diagnosis penyakit.",
    ["Pilih modul sesuai keluhan", "Jawab pertanyaan wawancara satu per satu", "Baca hasil dan buka riwayat skrining"],
    "Tanya", "skrining klinis", "kaca-pembesar", "#08283A", "#fff", "S",
  ],
  [
    "Tes pancaindra",
    "Penglihatan, warna, dan pendengaran",
    "Jalankan tugas penglihatan, persepsi warna yang berkaitan dengan buta warna, serta pendengaran di Deteksi Dini. Hasilnya bersifat skrining atau eksplorasi mandiri dan bukan diagnosis klinis.",
    ["Coba tugas ketajaman penglihatan", "Jelajahi tugas persepsi warna", "Coba modul pendengaran dan tinnitus"],
    "Mata", "& pendengaran", "kaca-pembesar", "#CBE4F5", "#08283A", "S",
  ],
  [
    "Radar otomatis",
    "Cari fasilitas sekitar dengan izin GPS",
    "Saat izin lokasi diberikan, Radar mencoba mendeteksi posisi perangkat dan mencari fasilitas kesehatan di sekitar. Kamu juga bisa mencari kota atau alamat secara manual serta menelusuri informasi obat.",
    ["Coba lokasi GPS saat halaman dibuka", "Cari puskesmas, klinik, dan apotek sekitar", "Gunakan pencarian lokasi manual bila diperlukan"],
    "GPS", "atau lokasi manual", "mencatat", "#fff", "#08283A", "W",
  ],
  [
    "Komunitas",
    "Posting, berdiskusi, dan temukan dokter",
    "Tulis posting di Komunitas, tambahkan foto atau video, lalu baca dan tanggapi cerita anggota lain. Direktori dokter dan jadwal konsultasi juga tersedia di sana.",
    ["Buat posting dengan teks, foto, atau video", "Sukai, komentari, dan simpan posting", "Lihat direktori serta jadwal dokter"],
    "Ruang", "komunitas", "peluk-hati", "#08283A", "#fff", "T",
  ],
  [
    "Pengingat obat",
    "Atur jadwal dan catat dosis",
    "Buat jadwal obat atau perawatan luka, lalu tandai setiap jadwal yang sudah dilakukan atau dilewati. Pilihan pemberitahuan bergantung pada perangkat dan izin yang diberikan.",
    ["Atur satu atau beberapa jam pengingat", "Tandai sudah dilakukan atau dilewati", "Lihat riwayat kepatuhan jadwal"],
    "Jadwal", "obat & perawatan", "p3k", "#1C8CD8", "#fff", "T",
  ],
  [
    "Pindai kesehatan",
    "Hasil lab, kulit, atau luka",
    "Unggah hasil laboratorium atau foto kulit dan luka untuk memperoleh analisis awal. Hasilnya perlu dibaca bersama batasan yang ditampilkan aplikasi dan bukan diagnosis dokter.",
    ["Pilih berkas hasil laboratorium", "Ambil atau unggah foto kulit dan luka", "Baca hasil beserta batasannya"],
    "3", "jenis analisis", "peluk-hati", "#fff", "#08283A", "S",
  ],
  [
    "Catatan SOAP",
    "Buka riwayat pemeriksaan",
    "Lihat catatan medis SOAP yang tersimpan di akun. Catatan lama tersedia di Riwayat SOAP dan dapat dibuka kembali, disalin, atau diekspor.",
    ["Lihat keluhan, temuan, asesmen, dan rencana", "Buka Riwayat SOAP", "Salin atau ekspor catatan"],
    "SOAP", "riwayat catatan", "mencatat", "#FFD66B", "#08283A", "S",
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

import type { InterviewEvidenceCatalog } from './interview-evidence-types';

export const riskToolEvidence = {
  diabetes_risk_findrisc: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Usia, IMT, kategori lingkar pinggang, aktivitas, pola makan, riwayat obat, gula darah, keluarga, dan gejala tambahan.',
    rationale: 'Riwayat dan antropometri membantu memperkirakan risiko diabetes tipe 2 di masa depan. Gejala tambahan digunakan untuk konteks tindak lanjut saat ini.',
    limit: 'Populasi, kategori dan tambahan triase aplikasi dapat berbeda dari studi FINDRISC. Hasil tidak memberikan probabilitas yang tervalidasi untuk pengguna BantuSehat.',
    sources: [{
      title: 'Lindström & Tuomilehto · The Diabetes Risk Score (2003)',
      href: 'https://pubmed.ncbi.nlm.nih.gov/12610029/',
      type: 'Studi primer',
      summary: 'Mengembangkan dan menguji skor faktor risiko pada kohort berbasis populasi di Finlandia untuk memprediksi diabetes tipe 2.',
    }],
  },
  sleep_apnea_stopbang: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Dengkur, kantuk, henti napas yang diamati, hipertensi, IMT, usia, lingkar leher, jenis kelamin, dan kantuk saat mengemudi.',
    rationale: 'Gejala dan karakteristik tubuh merupakan bagian pendekatan STOP-Bang untuk memilah risiko apnea tidur. Kantuk saat mengemudi menambah konteks keselamatan.',
    limit: 'Studi pengembangan melibatkan pasien bedah. Pertanyaan tambahan dan skor aplikasi belum divalidasi untuk populasi pengguna dan tidak menggantikan pemeriksaan tidur.',
    sources: [{
      title: 'Chung dkk. · STOP Questionnaire (2008)',
      href: 'https://pubmed.ncbi.nlm.nih.gov/18431116/',
      type: 'Studi primer',
      summary: 'Membandingkan pertanyaan STOP, dengan dan tanpa tambahan faktor BANG, terhadap pemeriksaan tidur pada pasien praoperasi.',
    }],
  },
  copd_capture: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Paparan asap atau debu, variasi napas, sesak saat aktivitas, kelelahan, riwayat pernapasan, dan tanda bahaya.',
    rationale: 'Paparan dan dampak gejala membantu mengenali keluhan yang layak dinilai lebih lanjut.',
    limit: 'Studi CAPTURE menggabungkan kuesioner dan pengukuran arus puncak ekspirasi pada peserta tertentu. Modul ini tidak mengukur arus puncak atau menjalankan algoritme CAPTURE lengkap. Diagnosis PPOK memerlukan spirometri.',
    sources: [{
      title: 'Martinez dkk. · Pengembangan CAPTURE (2017)',
      href: 'https://pubmed.ncbi.nlm.nih.gov/27783539/',
      type: 'Studi primer',
      summary: 'Mengembangkan cara menemukan pasien dengan kemungkinan PPOK yang belum dikenali, dengan memadukan pertanyaan dan pengukuran fungsi napas.',
    }],
  },
  frailty_frail: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Kelelahan, kemampuan naik tangga, berjalan, jumlah kondisi kesehatan, penurunan berat badan, dan jatuh.',
    rationale: 'FRAIL merangkum lima domain terkait cadangan fisik dan keterbatasan fungsi. Riwayat jatuh memberi konteks tambahan.',
    limit: 'Butir jatuh berada di luar lima domain FRAIL. Sebutan tingkat risiko dan penilaian aplikasi tidak menggantikan asesmen fungsi geriatri.',
    sources: [{
      title: 'Morley dkk. · FRAIL dan luaran kesehatan (2012)',
      href: 'https://pubmed.ncbi.nlm.nih.gov/22836700/',
      type: 'Studi primer',
      summary: 'Menguji hubungan kuesioner FRAIL dengan luaran kesehatan pada kohort orang dewasa paruh baya Afrika-Amerika.',
    }],
  },
  ipss: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Tujuh keluhan terkait berkemih, termasuk aliran lemah, rasa tidak tuntas, nokturia, dan satu pertanyaan tambahan tentang tidak bisa BAK.',
    rationale: 'Tujuh butir menilai beban gejala saluran kemih bawah. Ketidakmampuan BAK dicatat terpisah karena dapat memerlukan penilaian segera.',
    limit: 'Total gejala tidak membuktikan pembesaran prostat. Pertanyaan tambahan dan versi aplikasi tidak termasuk dalam studi indeks asli.',
    sources: [{
      title: 'Barry dkk. · AUA Symptom Index (1992)',
      href: 'https://doi.org/10.1016/S0022-5347(17)36966-5',
      type: 'Studi primer',
      summary: 'Mengembangkan dan menguji tujuh butir untuk mengukur beratnya gejala saluran kemih bawah dalam konteks pembesaran prostat jinak.',
    }],
  },
  osteoporosis_osta: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Kategori usia, kategori berat badan, riwayat fraktur, dan pemakaian steroid.',
    rationale: 'Usia dan berat badan dipilih karena digunakan dalam OSTA. Fraktur dan steroid memberi konteks klinis tambahan.',
    limit: 'OSTA asli memakai angka usia dan berat badan dengan rumus tertentu. Aplikasi memakai kategori serta poin tambahan, sehingga hasilnya tidak ekuivalen dengan OSTA asli atau hasil pengukuran kepadatan tulang.',
    sources: [{
      title: 'Koh dkk. · Osteoporosis Self-Assessment Tool for Asians (2001)',
      href: 'https://pubmed.ncbi.nlm.nih.gov/11580084/',
      type: 'Studi primer',
      summary: 'Mengembangkan alat sederhana berbasis usia dan berat badan untuk menemukan perempuan Asia pascamenopause yang mungkin perlu evaluasi osteoporosis.',
    }],
  },
} satisfies InterviewEvidenceCatalog;

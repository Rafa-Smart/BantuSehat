import type { InterviewEvidenceCatalog } from './interview-evidence-types';

export const riskToolEvidence = {
  diabetes_risk_findrisc: {
    version: '1.0.0',
    basis: 'Adaptasi instrumen',
    inputs: 'Usia, indeks berat badan (IMT), lingkar perut, aktivitas, pola makan, riwayat obat, gula darah, keluarga, dan keluhan tambahan.',
    rationale: 'Riwayat serta ukuran tubuh membantu memperkirakan risiko diabetes tipe 2 di masa depan. Keluhan tambahan dipakai untuk menentukan langkah saat ini.',
    limit: 'Kelompok peserta, kategori, dan tambahan penilaian aplikasi bisa berbeda dari penelitian FINDRISC. Hasilnya bukan peluang risiko yang sudah teruji untuk pengguna BantuSehat.',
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
    inputs: 'Mendengkur, mengantuk, napas berhenti saat tidur yang dilihat orang lain, tekanan darah tinggi, IMT, usia, lingkar leher, jenis kelamin, dan mengantuk saat menyetir.',
    rationale: 'Keluhan dan ciri tubuh adalah bagian dari cara STOP-Bang untuk memilah risiko henti napas saat tidur (apnea tidur). Mengantuk saat menyetir menambah pertimbangan keselamatan.',
    limit: 'Penelitian pengembangannya dilakukan pada pasien operasi. Pertanyaan tambahan dan skor aplikasi belum diuji pada pengguna BantuSehat dan tidak menggantikan tes tidur.',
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
    inputs: 'Paparan asap atau debu, napas yang naik-turun, sesak saat beraktivitas, rasa lelah, riwayat penyakit paru, dan tanda bahaya.',
    rationale: 'Paparan dan seberapa besar keluhan mengganggu membantu mengenali kapan keluhan napas perlu diperiksa lebih lanjut.',
    limit: 'Studi CAPTURE memakai kuesioner sekaligus alat ukur tiupan napas (arus puncak). Modul ini tidak mengukur tiupan napas dan tidak menjalankan CAPTURE secara lengkap. Untuk memastikan PPOK perlu tes fungsi paru (spirometri).',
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
    inputs: 'Rasa lelah, kemampuan naik tangga, berjalan, jumlah penyakit yang dimiliki, berat badan turun, dan riwayat jatuh.',
    rationale: 'FRAIL merangkum lima hal yang menunjukkan kekuatan fisik dan keterbatasan gerak. Riwayat jatuh menambah gambaran.',
    limit: 'Pertanyaan tentang jatuh tidak termasuk lima hal FRAIL. Tingkat risiko dari aplikasi tidak menggantikan pemeriksaan kemampuan fisik lansia oleh tenaga kesehatan.',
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
    inputs: 'Tujuh keluhan saat buang air kecil, seperti pancaran lemah, rasa tidak tuntas, sering bangun malam untuk BAK, dan satu pertanyaan tambahan tentang tidak bisa BAK.',
    rationale: 'Tujuh pertanyaan menilai seberapa berat keluhan saluran kemih bagian bawah. Tidak bisa BAK dicatat terpisah karena mungkin perlu segera ditangani.',
    limit: 'Total skor tidak membuktikan pembesaran prostat. Pertanyaan tambahan dan versi aplikasi tidak termasuk dalam penelitian aslinya.',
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
    inputs: 'Kelompok usia, kelompok berat badan, riwayat patah tulang, dan pemakaian obat steroid.',
    rationale: 'Usia dan berat badan dipilih karena dipakai dalam alat ukur OSTA. Patah tulang dan steroid menambah gambaran.',
    limit: 'OSTA aslinya memakai angka usia dan berat badan dengan rumus tertentu. Aplikasi memakai kelompok dan poin tambahan, jadi hasilnya tidak sama dengan OSTA asli atau tes kepadatan tulang.',
    sources: [{
      title: 'Koh dkk. · Osteoporosis Self-Assessment Tool for Asians (2001)',
      href: 'https://pubmed.ncbi.nlm.nih.gov/11580084/',
      type: 'Studi primer',
      summary: 'Mengembangkan alat sederhana berbasis usia dan berat badan untuk menemukan perempuan Asia pascamenopause yang mungkin perlu evaluasi osteoporosis.',
    }],
  },
} satisfies InterviewEvidenceCatalog;

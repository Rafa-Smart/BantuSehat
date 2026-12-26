/// Panduan awam tiap tes Deteksi Dini (sama isinya dengan `test-guides.ts` di web):
/// untuk apa, persiapan, langkah, dan arti tombol. Murni data.
enum TestGuideId {
  acuity,
  contrast,
  amsler,
  jaeger,
  duochrome,
  visualField,
  astigmatism,
  colorVision,
  pureTone,
  reaction,
  recall,
  trail,
  tmtB,
  stroop,
  digitSpan,
  sdmt,
  clockDrawing,
}

class TestGuide {
  const TestGuide({
    required this.id,
    required this.title,
    required this.summary,
    required this.purpose,
    required this.duration,
    required this.prepare,
    required this.steps,
    this.controls = const [],
  });

  final TestGuideId id;
  final String title;
  final String summary;
  final String purpose;
  final String duration;
  final List<String> prepare;
  final List<String> steps;
  final List<String> controls;
}

TestGuide testGuide(TestGuideId id) => _guides[id]!;

const _guides = <TestGuideId, TestGuide>{
  TestGuideId.acuity: TestGuide(
    id: TestGuideId.acuity,
    title: 'Ketajaman Mata',
    summary: 'Tentukan ke arah mana huruf E menghadap, makin lama makin kecil.',
    purpose: 'Mengetahui seberapa jelas Anda melihat benda jauh, mirip tes baca huruf di klinik mata. Hasilnya membantu menilai perlu tidaknya periksa mata atau ukur kacamata.',
    duration: '±5 menit',
    prepare: [
      'Siapkan kartu ATM atau KTP untuk mengatur ukuran layar (sekali saja).',
      'Duduk sekitar 2 meter dari layar di ruangan terang tanpa silau.',
      'Pakai kacamata atau lensa kontak bila biasa memakainya.',
    ],
    steps: [
      'Atur layar dengan kartu.',
      'Latihan 2 kali agar paham caranya.',
      'Tes mata kanan: tutup mata kiri, lalu jawab arah huruf E.',
      'Tes mata kiri: tutup mata kanan, ulangi.',
      'Baca hasil dan penjelasannya.',
    ],
    controls: [
      'Huruf E punya tiga garis seperti jari. Jawab ke mana jari-jari itu menghadap: atas, bawah, kiri, atau kanan.',
      'Tombol "Buram" dipakai bila huruf sudah tidak terlihat jelas. Jangan menebak.',
      'Tumbling E adalah huruf E yang diputar. Landolt C adalah lingkaran dengan celah: jawab ke mana celahnya menghadap. Pilih E bila ragu.',
    ],
  ),
  TestGuideId.contrast: TestGuide(
    id: TestGuideId.contrast,
    title: 'Kontras Huruf',
    summary: 'Baca huruf yang makin pudar dari latar belakangnya.',
    purpose: 'Melihat kemampuan membedakan benda yang warnanya mirip dengan latar, misalnya di cahaya redup atau saat berkabut. Bisa menurun lebih dulu daripada ketajaman biasa, misalnya pada katarak atau glaukoma.',
    duration: '±3 menit',
    prepare: [
      'Atur kecerahan layar sedang dan matikan mode malam.',
      'Duduk sekitar 40 cm dari layar, pakai kacamata baca bila biasa.',
      'Ruangan terang tanpa silau di layar.',
    ],
    steps: [
      'Tes dilakukan mata kanan dulu, lalu mata kiri (tutup mata lainnya).',
      'Huruf muncul makin pudar di layar.',
      'Pilih huruf yang Anda lihat dari tombol pilihan.',
      'Bila sudah tidak terlihat, tekan "Tidak Terlihat", lalu "Akhiri Mata Ini" bila ingin berhenti lebih awal.',
      'Baca hasil dan penjelasannya.',
    ],
  ),
  TestGuideId.amsler: TestGuide(
    id: TestGuideId.amsler,
    title: 'Garis Kisi (Amsler)',
    summary: 'Tatap titik di tengah kisi dan tandai garis yang tampak bengkok atau hilang.',
    purpose: 'Memeriksa bagian tengah penglihatan, yang dipakai untuk membaca dan mengenali wajah. Garis bengkok atau bagian kosong bisa menjadi tanda gangguan di bagian tengah retina (makula) dan perlu diperiksa dokter mata.',
    duration: '±3 menit',
    prepare: [
      'Duduk sekitar 30–40 cm dari layar.',
      'Pakai kacamata baca bila biasa memakainya.',
      'Tutup satu mata, tes mata satunya bergantian.',
    ],
    steps: [
      'Tutup mata kiri, tatap titik hitam di tengah kisi dengan mata kanan.',
      'Tanpa menggerakkan mata, lihat apakah ada garis bengkok, buram, atau kotak yang hilang.',
      'Ketuk kotak yang tampak bermasalah, lalu pilih jenis keluhan: "Bergelombang", "Ada Bagian Hilang", atau "Buram/Mengecil". Bila semuanya tampak lurus, tidak perlu menandai apa pun.',
      'Ulangi untuk mata kiri, lalu baca hasil.',
    ],
  ),
  TestGuideId.jaeger: TestGuide(
    id: TestGuideId.jaeger,
    title: 'Baca Dekat (Jaeger)',
    summary: 'Baca kalimat dengan ukuran huruf makin kecil.',
    purpose: 'Mengetahui apakah Anda masih nyaman membaca dari jarak dekat. Sulit membaca tulisan kecil di usia 40-an ke atas sering tanda mata plus (presbiopia), yang bisa dibantu kacamata baca.',
    duration: '±3 menit',
    prepare: [
      'Atur layar dengan kartu (sekali saja, sama seperti tes ketajaman).',
      'Pegang atau letakkan layar sekitar 40 cm dari mata.',
      'Pakai kacamata baca bila biasa memakainya.',
    ],
    steps: [
      'Atur ukuran layar dengan kartu ATM atau KTP bila diminta.',
      'Mulai dengan mata kanan, lalu mata kiri (tutup mata lainnya).',
      'Baca kalimat yang tampil, lalu pilih kata yang ada di kalimat itu untuk mengecek Anda benar-benar membacanya.',
      'Ukuran huruf makin kecil sampai Anda tidak nyaman membacanya, lalu baca hasil.',
    ],
  ),
  TestGuideId.duochrome: TestGuide(
    id: TestGuideId.duochrome,
    title: 'Merah–Hijau (Duokrom)',
    summary: 'Pilih sisi yang hurufnya tampak lebih jelas: merah atau hijau.',
    purpose: 'Memberi petunjuk apakah ukuran kacamata Anda sudah pas atau mata cenderung rabun jauh/dekat. Ini bukan pengganti ukur kacamata di optik atau klinik.',
    duration: '±2 menit',
    prepare: [
      'Pakai kacamata yang biasa Anda pakai.',
      'Duduk sekitar 1 meter dari layar.',
      'Tes dilakukan 3 kali dengan urutan warna acak.',
    ],
    steps: [
      'Mulai dengan mata kanan, lalu mata kiri (tutup mata lainnya).',
      'Lihat dua sisi, merah dan hijau, yang berisi huruf.',
      'Tekan "Merah Lebih Jelas", "Hijau Lebih Jelas", atau "Sama Jelas".',
      'Diulang 3 kali dengan urutan warna acak, lalu baca hasil.',
    ],
  ),
  TestGuideId.visualField: TestGuide(
    id: TestGuideId.visualField,
    title: 'Luas Pandangan',
    summary: 'Tatap titik di tengah, ketuk setiap kali melihat kilatan di tepi layar.',
    purpose: 'Memeriksa apakah ada bagian tepi pandangan yang tidak terlihat. Penyempitan pandangan tepi bisa muncul perlahan tanpa terasa, misalnya pada glaukoma, jadi tes ini penting untuk deteksi dini.',
    duration: '±5 menit',
    prepare: [
      'Duduk sekitar 30 cm dari layar, pandangan lurus ke titik di tengah.',
      'Tutup satu mata, tes mata satunya bergantian.',
      'Jangan menggerakkan mata mengikuti kilatan.',
    ],
    steps: [
      'Tutup mata kiri, tatap tanda + di tengah layar dengan mata kanan, jangan mengikuti titik dengan mata.',
      'Saat titik kecil muncul di salah satu sudut layar, tekan "Kilat Terlihat!".',
      'Bila tanda + di tengah berkedip biru, tekan "Tanda + Biru".',
      'Ada 20 percobaan per mata (sebagian sengaja kosong untuk mengecek jawaban). Lanjut ke mata kiri, lalu baca hasil.',
    ],
    controls: [
      'Jangan menekan bila tidak melihat apa-apa. Menekan tanpa melihat membuat hasil kurang akurat.',
    ],
  ),
  TestGuideId.astigmatism: TestGuide(
    id: TestGuideId.astigmatism,
    title: 'Pola Garis Memancar',
    summary:
        'Lihat pola garis memancar dan pilih garis yang tampak lebih tegas.',
    purpose: 'Memberi petunjuk apakah penglihatan Anda kabur ke arah tertentu, tanda umum mata silinder (astigmatisme). Bukan pengukur ukuran kacamata.',
    duration: '±2 menit',
    prepare: [
      'Pakai kacamata yang biasa Anda pakai.',
      'Duduk sekitar 1 meter dari layar.',
      'Tes satu mata bergantian, tutup mata lainnya.',
    ],
    steps: [
      'Pakai kacamata yang biasa Anda pakai dan tes satu mata bergantian.',
      'Lihat pola garis memancar seperti jari-jari roda.',
      'Pilih garis yang tampak paling tegas atau paling hitam, atau jawaban yang sesuai bila semuanya sama.',
      'Ulangi untuk mata satunya, lalu baca hasil.',
    ],
  ),
  TestGuideId.colorVision: TestGuide(
    id: TestGuideId.colorVision,
    title: 'Buta Warna (12 Gambar)',
    summary:
        'Sebutkan angka yang tersamar di dalam gambar titik-titik berwarna.',
    purpose: 'Mengetahui apakah Anda sulit membedakan warna tertentu, terutama merah dan hijau. Ini tes awal buatan aplikasi dan bukan tes buta warna resmi (Ishihara).',
    duration: '±4 menit',
    prepare: [
      'Atur kecerahan layar sedang, matikan mode malam atau filter warna.',
      'Ruangan dengan cahaya alami atau lampu putih.',
      'Jangan memakai kacamata berwarna.',
    ],
    steps: [
      'Lihat gambar titik-titik berwarna.',
      'Pilih angka yang Anda lihat dari empat pilihan, atau "Tidak terlihat" bila tidak ada angka yang terlihat.',
      'Dua gambar pertama untuk memastikan Anda paham cara kerjanya.',
      'Selesaikan 12 gambar, lalu baca hasil.',
    ],
  ),
  TestGuideId.pureTone: TestGuide(
    id: TestGuideId.pureTone,
    title: 'Tes Nada',
    summary: 'Dengarkan bunyi dari pelan sampai keras, lalu tekan "Terdengar" bila Anda mendengarnya.',
    purpose: 'Memeriksa apakah kedua telinga Anda masih menangkap bunyi pelan, dari nada rendah (seperti bedug) sampai nada tinggi (seperti suara burung). Bila ada nada yang terdengar jauh lebih lemah, atau telinga kiri dan kanan berbeda, itu bisa jadi tanda awal telinga bermasalah. Ini bukan pengganti tes di dokter THT.',
    duration: '±6 menit',
    prepare: [
      'Pakai headphone atau earphone, bukan speaker.',
      'Duduk di ruangan yang sunyi: matikan TV dan kipas.',
      'Atur volume ponsel ke sekitar 50–60% lalu jangan diubah sampai tes selesai.',
      'Siapkan waktu sekitar 6 menit tanpa terganggu.',
    ],
    steps: [
      'Centang bahwa Anda memakai headphone dengan benar dan berada di ruangan tenang.',
      'Cek kiri dan kanan: tekan tombol cek, lalu pilih telinga mana yang mendengar nadanya.',
      'Tes dimulai dari telinga kanan. Tekan "Putar Nada", lalu pilih "Terdengar" atau "Tidak Terdengar". Nadanya makin pelan bila terdengar dan makin keras bila tidak.',
      'Lanjut ke telinga kiri dengan cara yang sama.',
      'Terakhir, nada 1000 Hz diulang sebentar untuk memastikan jawaban Anda konsisten. Setelah itu baca hasilnya.',
    ],
    controls: [
      'Jawab sesuai yang benar-benar terdengar, jangan menebak. Sebagian percobaan sengaja hening untuk mengecek jawaban. Menjawab "Terdengar" saat hening membuat hasil kurang bisa dipercaya.',
      'Bila nada terasa pelan sekali, tekan "Putar Nada" lagi. Anda boleh mendengarkan ulang sebelum menjawab.',
    ],
  ),
  TestGuideId.reaction: TestGuide(
    id: TestGuideId.reaction,
    title: 'Kecepatan Reaksi',
    summary: 'Ketuk layar secepatnya begitu penanda muncul.',
    purpose: 'Mengukur seberapa cepat otak Anda bereaksi. Reaksi yang melambat bisa karena kurang tidur, lelah, efek obat tertentu, atau sulit fokus. Satu kali tes tidak memastikan apa pun; yang berguna adalah membandingkan hasil dari hari ke hari.',
    duration: '±3 menit',
    prepare: [
      'Duduk nyaman dan fokus pada layar.',
      'Matikan notifikasi agar tidak terganggu.',
      'Pakai satu jari yang sama sepanjang tes.',
    ],
    steps: [
      'Ada latihan singkat dulu supaya Anda paham.',
      'Tunggu sampai penanda muncul di layar. Jangan menekan sebelum muncul.',
      'Begitu muncul, langsung ketuk layar secepat mungkin.',
      'Ulangi beberapa kali. Waktu tunggunya sengaja berubah-ubah.',
      'Baca hasilnya.',
    ],
    controls: [
      'Mengetuk sebelum penanda muncul dihitung sebagai "kecepatan palsu", jadi tunggulah dulu.',
    ],
  ),
  TestGuideId.recall: TestGuide(
    id: TestGuideId.recall,
    title: 'Ingat 5 Kata',
    summary: 'Hafalkan lima kata, lalu ingat kembali setelah beberapa menit.',
    purpose: 'Melihat daya ingat jangka pendek. Sulit mengingat kata yang baru dilihat bisa menjadi tanda awal gangguan daya ingat, tapi juga sering karena lelah, stres, atau kurang tidur. Karena itu hasilnya dilihat bersama keluhan Anda, bukan sendirian.',
    duration: '±5 menit',
    prepare: [
      'Jangan menulis atau memotret kata-katanya.',
      'Siapkan waktu 5 menit tanpa gangguan.',
    ],
    steps: [
      'Lihat lima kata yang tampil, lalu hafalkan.',
      'Kerjakan tugas pengalih singkat, misalnya berhitung. Ini sengaja agar Anda tidak terus mengulang kata di kepala.',
      'Setelah itu, ingat kata tadi: ketik atau pilih kata yang masih Anda ingat.',
      'Baca hasilnya.',
    ],
    controls: [
      'Tidak apa-apa bila hanya ingat sebagian. Jangan menebak berlebihan.',
    ],
  ),
  TestGuideId.trail: TestGuide(
    id: TestGuideId.trail,
    title: 'Sambung Titik A',
    summary: 'Ketuk lingkaran berangka secara berurutan: 1, lalu 2, lalu 3, sampai habis.',
    purpose: 'Ini seperti permainan menyambung titik. Yang diukur adalah seberapa cepat dan teliti otak Anda mencari angka berikutnya lalu menyentuhnya. Makin lambat atau makin sering salah, bisa jadi tanda otak sedang lelah, sulit fokus, atau ada gangguan berpikir yang perlu dicek dokter. Ini bukan tes kepintaran.',
    duration: '±3 menit',
    prepare: [
      'Duduk nyaman dan pegang ponsel dengan stabil.',
      'Pakai satu jari saja.',
      'Kerjakan secepat mungkin, tetapi jangan asal ketuk.',
    ],
    steps: [
      'Ada latihan singkat dulu supaya Anda paham caranya.',
      'Di layar ada lingkaran berisi angka yang tersebar. Cari angka 1, lalu ketuk.',
      'Lanjut cari angka 2 dan ketuk, lalu 3, dan seterusnya sampai angka terakhir.',
      'Bila salah ketuk, ketuk lingkaran yang benar. Salah ketuk tercatat sebagai kesalahan.',
      'Waktu dihitung dari ketukan pertama sampai terakhir. Setelah selesai, baca hasilnya.',
    ],
    controls: [
      'Contoh: bila ada lingkaran 1, 2, dan 3, ketuk 1 dulu, lalu 2, lalu 3.',
    ],
  ),
  TestGuideId.tmtB: TestGuide(
    id: TestGuideId.tmtB,
    title: 'Sambung Titik B',
    summary:
        'Ketuk angka dan huruf bergantian: 1, A, 2, B, 3, C, dan seterusnya.',
    purpose: 'Sama seperti Sambung Titik A, tetapi lebih sulit: Anda harus bergantian antara angka dan huruf. Ini melatih otak berpindah dari satu aturan ke aturan lain, yang disebut kelenturan berpikir. Hasilnya dibandingkan dengan versi A. Bila B jauh lebih lambat dari A, itu yang perlu diperhatikan. Ini bukan tes kepintaran.',
    duration: '±4 menit',
    prepare: [
      'Kerjakan Sambung Titik A dulu agar terbiasa.',
      'Siapkan waktu tanpa gangguan.',
      'Pakai satu jari dan kerjakan secepat mungkin tanpa asal ketuk.',
    ],
    steps: [
      'Ada latihan singkat dulu.',
      'Di layar ada lingkaran berisi angka dan huruf. Ketuk 1 dulu.',
      'Lalu ketuk huruf A, kemudian angka 2, lalu huruf B, lalu angka 3, lalu huruf C. Terus bergantian sampai selesai.',
      'Bila salah ketuk, ketuk lingkaran yang benar.',
      'Baca hasilnya.',
    ],
    controls: [
      'Ingat pola ini: angka, huruf, angka, huruf. Contoh: 1, A, 2, B, 3, C.',
    ],
  ),
  TestGuideId.stroop: TestGuide(
    id: TestGuideId.stroop,
    title: 'Warna & Kata',
    summary: 'Pilih warna tinta tulisannya, bukan arti katanya.',
    purpose: 'Otak cenderung membaca kata lebih dulu daripada melihat warnanya. Tes ini menguji kemampuan menahan jawaban otomatis itu dan tetap fokus. Contoh: kata "MERAH" ditulis dengan tinta biru. Jawaban yang benar adalah biru, bukan merah. Bila sering salah atau sangat lambat, bisa jadi tanda kurang fokus atau lelah.',
    duration: '±3 menit',
    prepare: [
      'Duduk nyaman dan fokus.',
      'Kerjakan secepat mungkin, tapi tetap teliti.',
    ],
    steps: [
      'Ada latihan singkat dulu.',
      'Lihat kata berwarna di layar. Abaikan artinya, lihat warna tintanya saja.',
      'Tekan tombol yang sesuai dengan warna tinta itu.',
      'Baca hasilnya.',
    ],
    controls: [
      'Contoh: kata "HIJAU" yang tintanya merah, tekan tombol "Merah".',
    ],
  ),
  TestGuideId.digitSpan: TestGuide(
    id: TestGuideId.digitSpan,
    title: 'Ingat Angka',
    summary: 'Lihat deretan angka sebentar, lalu ketik ulang dengan urutan yang sama.',
    purpose: 'Mengukur ingatan singkat, yaitu kemampuan menyimpan sesuatu di kepala selama beberapa detik, seperti mengingat nomor telepon sebelum mengetiknya. Dipakai untuk melihat perhatian dan ingatan jangka pendek.',
    duration: '±3 menit',
    prepare: [
      'Jangan menulis angka di kertas.',
      'Siapkan waktu tanpa gangguan.',
    ],
    steps: [
      'Lihat deretan angka yang tampil sebentar.',
      'Setelah angkanya hilang, ketik ulang dengan urutan yang sama.',
      'Deretan makin panjang sampai Anda salah.',
      'Baca hasilnya.',
    ],
    controls: ['Contoh: bila tampil 4 7 2, ketik 472. Urutan harus sama.'],
  ),
  TestGuideId.sdmt: TestGuide(
    id: TestGuideId.sdmt,
    title: 'Cocokkan Simbol',
    summary: 'Cocokkan simbol dengan angkanya secepat mungkin.',
    purpose: 'Mengukur kecepatan berpikir dan perhatian. Skor rendah bisa karena lelah, kurang tidur, atau sulit fokus, jadi hasilnya perlu dilihat bersama keluhan Anda dan dibandingkan dari waktu ke waktu.',
    duration: '±2 menit',
    prepare: [
      'Siapkan waktu sekitar 90 detik tanpa gangguan.',
      'Kerjakan secepat mungkin tanpa mengorbankan ketelitian.',
    ],
    steps: [
      'Ada latihan singkat dulu.',
      'Lihat tabel di atas yang memasangkan tiap simbol dengan sebuah angka.',
      'Saat satu simbol muncul, ketuk angka yang berpasangan dengannya.',
      'Lakukan terus sampai waktu habis, lalu baca hasilnya.',
    ],
    controls: [
      'Contoh: bila di tabel simbol bintang berpasangan dengan angka 3, saat bintang muncul ketuk angka 3.',
    ],
  ),
  TestGuideId.clockDrawing: TestGuide(
    id: TestGuideId.clockDrawing,
    title: 'Menggambar Jam',
    summary: 'Gambar jam lengkap dengan angka dan jarum yang menunjuk waktu tertentu.',
    purpose: 'Menggambar jam butuh banyak kemampuan sekaligus: merencanakan, mengatur ruang, dan memahami waktu. Karena itu dokter sering memakainya sebagai tes awal gangguan daya pikir. Gambar yang tidak rapi tidak otomatis berarti masalah. Yang dilihat adalah susunan angka dan posisi jarum.',
    duration: '±3 menit',
    prepare: [
      'Pakai jari atau pena layar pada area gambar.',
      'Jangan melihat jam asli.',
    ],
    steps: [
      'Gambar lingkaran sebagai wajah jam.',
      'Tulis semua angka jam di tempat yang benar.',
      'Gambar dua jarum yang menunjuk waktu yang diminta di layar.',
      'Simpan, lalu baca hasilnya.',
    ],
    controls: [
      'Tidak perlu bagus atau indah. Fokus pada angka yang lengkap dan jarum yang tepat.',
    ],
  ),
};

import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { AlertTriangleIcon, CameraIcon, ChatIcon, CheckIcon, DocumentIcon, LocationIcon, RefreshIcon, PhoneIcon, ArrowRightIcon } from '@/presentation/components/icons';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicNavbar } from '@/presentation/landing/public-navbar';

export const metadata = {
  title: 'Panduan Penggunaan BantuSehat | MediCore AI',
  description: 'Panduan lengkap cara pakai 6 modul klinis HEALTY, panduan pengambilan foto scanner medis, pemahaman arti kode warna triase, dan akses darurat 119.',
};

function PanduanTriaseSection() {
  return (
    <section aria-labelledby="triase-colors-title" className="space-y-6">
      <div className="space-y-2 text-left">
        <span className="text-xs font-bold text-sky-700 uppercase tracking-wide">Klasifikasi Medis Standar KMK 1186/2022</span>
        <h2 id="triase-colors-title" className="text-2xl font-extrabold text-navy-800 tracking-tight">Arti Kode Warna Triase</h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed">Setiap hasil analisis triase HEALTY mengkategorikan kondisi pasien ke dalam 3 tingkatan prioritas kegawatan klinis:</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <FrostedGlassCard padding="p-6" className="space-y-4 border-l-4 border-l-rose-500 text-left">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800">PRIORITAS 1</span>
            <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
          </div>
          <h3 className="text-lg font-bold text-navy-800">Merah (Kritis - Prioritas 1)</h3>
          <p className="text-xs text-text-body leading-relaxed font-normal">Kondisi yang mengancam nyawa atau fungsi organ vital. Pasien membutuhkan penanganan medis segera tanpa penundaan.</p>
          <div className="pt-2 border-t border-slate-200/70 text-xs text-rose-900 font-medium"><strong>Tanda Bahaya:</strong> Sesak napas berat, nyeri dada kiri tembus ke belakang, penurunan kesadaran, perdarahan masif, kejang aktif.</div>
          <a href="/sos" className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:text-rose-800 pt-1"><span>Buka Akses Darurat 119</span><ArrowRightIcon size={14} /></a>
        </FrostedGlassCard>
        <FrostedGlassCard padding="p-6" className="space-y-4 border-l-4 border-l-amber-500 text-left">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800">PRIORITAS 2</span>
            <span className="w-3 h-3 rounded-full bg-amber-500" />
          </div>
          <h3 className="text-lg font-bold text-navy-800">Kuning (Observasi - Prioritas 2)</h3>
          <p className="text-xs text-text-body leading-relaxed font-normal">Kondisi darurat yang berpotensi memburuk bila tidak ditangani dalam beberapa jam. Pasien memerlukan observasi klinis di faskes primer.</p>
          <div className="pt-2 border-t border-slate-200/70 text-xs text-amber-900 font-medium"><strong>Contoh:</strong> Demam tinggi lebih dari 3 hari, dehidrasi sedang dengan muntah berkepanjangan, nyeri perut akut, patah tulang tertutup.</div>
        </FrostedGlassCard>
        <FrostedGlassCard padding="p-6" className="space-y-4 border-l-4 border-l-emerald-500 text-left">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800">PRIORITAS 3</span>
            <span className="w-3 h-3 rounded-full bg-emerald-500" />
          </div>
          <h3 className="text-lg font-bold text-navy-800">Hijau (Ringan - Prioritas 3)</h3>
          <p className="text-xs text-text-body leading-relaxed font-normal">Kondisi non-urgent yang dapat ditangani dengan edukasi mandiri, perawatan di rumah, dan terapi suportif obat bebas resmi BPOM.</p>
          <div className="pt-2 border-t border-slate-200/70 text-xs text-emerald-900 font-medium"><strong>Contoh:</strong> Batuk pilek biasa tanpa sesak napas, luka lecet ringan terkelupas, dermatitis kontak ringan, dispepsia ringan.</div>
        </FrostedGlassCard>
      </div>
    </section>
  );
}

function PanduanModulesSection() {
  const modules = [
    { icon: <ChatIcon size={18} />, bg: 'bg-sky-100', text: 'text-sky-700', title: 'Triase & Chatbot', sub: 'Konsultasi Interaktif 24/7', desc: 'Ceritakan keluhan fisik Anda secara mendetail. AI mengevaluasi gejala berdasarkan panduan praktik klinis KMK 1186, menanyakan tanda bahaya penyerta, dan menghasilkan tingkat urgensi beserta anjuran tindakan awal.' },
    { icon: <DocumentIcon size={18} />, bg: 'bg-teal-100', text: 'text-teal-700', title: 'LabScan LOINC', sub: 'Normalisasi Hasil Laboratorium', desc: 'Unggah berkas PDF atau foto lembar tes lab Anda. Mesin OCR MarkItDown mengekstrak parameter darah rutin, kolesterol, glukosa, lalu menormalkannya ke standar baku LOINC Kemenkes RI dengan tanda indikator Tinggi/Normal/Rendah.' },
    { icon: <CameraIcon size={18} />, bg: 'bg-rose-100', text: 'text-rose-700', title: 'DermaScan Kulit', sub: 'Skrining Visual Lesi & Grad-CAM', desc: 'Ambil foto lesi kulit atau tahi lalat yang dicurigai. Model CNN mengestimasi kelas risiko dan menampilkan peta aktivasi Grad-CAM untuk menunjukkan area fokus analisis visual sebelum Anda berkonsultasi ke dokter spesialis kulit.' },
    { icon: <AlertTriangleIcon size={18} />, bg: 'bg-amber-100', text: 'text-amber-700', title: 'WoundScan Evaluasi Luka', sub: 'Analisis Kondisi Luka & Panduan P3K', desc: 'Pindai foto luka bakar, luka robek, atau luka tusuk. Sistem menilai estimasi luas dan tanda infeksi sekunder, lalu memberikan panduan pertolongan pertama (P3K) medis yang tepat guna mencegah komplikasi.' },
    { icon: <LocationIcon size={18} />, bg: 'bg-emerald-100', text: 'text-emerald-700', title: 'Radar Faskes & Apotek BPOM', sub: 'Navigasi Spasial & Katalog NIE Resmi', desc: 'Temukan puskesmas, klinik, dan apotek terdekat via OpenStreetMap. Cari nama obat untuk memeriksa nomor izin edar (NIE), kandungan aktif, dan dosis lazim dari basis data resmi BPOM PIONAS Republik Indonesia.' },
    { icon: <RefreshIcon size={18} />, bg: 'bg-indigo-100', text: 'text-indigo-700', title: 'SOAP & Pengingat Obat', sub: 'Rekam Medis Permenkes 24/2022 & Alarm', desc: 'Setiap sesi konsultasi otomatis tersusun menjadi lembar SOAP (Subjective, Objective, Assessment, Plan) yang dapat dicetak atau diekspor ke PDF. Pasien dapat langsung menjadwalkan alarm minum obat harian untuk menjaga kepatuhan terapi.' },
  ];
  return (
    <section aria-labelledby="modules-guide-title" className="space-y-6">
      <div className="space-y-2 text-left">
        <span className="text-xs font-bold text-sky-700 uppercase tracking-wide">Eksplorasi Lengkap</span>
        <h2 id="modules-guide-title" className="text-2xl font-extrabold text-navy-800 tracking-tight">Panduan 6 Modul Fitur</h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed">Pelajari cara memanfaatkan seluruh kemampuan kecerdasan buatan HEALTY untuk kebutuhan Anda:</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {modules.map((m) => (
          <FrostedGlassCard key={m.title} padding="p-6" className="space-y-3 text-left">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl ${m.bg} ${m.text} flex items-center justify-center shrink-0`}>{m.icon}</div>
              <div><h3 className="text-base font-bold text-navy-800">{m.title}</h3><span className="text-[11px] text-text-muted">{m.sub}</span></div>
            </div>
            <p className="text-xs text-text-body leading-relaxed font-normal">{m.desc}</p>
          </FrostedGlassCard>
        ))}
      </div>
    </section>
  );
}

function PanduanPhotoTipsSection() {
  const tips = [
    { bg: 'bg-teal-100', text: 'text-teal-700', title: 'LabScan: Hindari Pantulan Kilau', desc: 'Letakkan lembar hasil lab di atas permukaan rata dan datar. Jangan gunakan lampu kilat (flash) langsung yang menyebabkan pantulan cahaya (glare). Pastikan seluruh kolom parameter, angka rujukan, dan satuan terlihat tajam tanpa blur.' },
    { bg: 'bg-rose-100', text: 'text-rose-700', title: 'DermaScan: Jarak 10-15 cm', desc: 'Posisikan lensa kamera sejajar tegak lurus dengan lesi kulit pada jarak ideal 10–15 cm. Gunakan cahaya matahari alami atau ruangan yang terang. Hindari bayangan tangan atau perangkat menutupi lesi yang sedang difoto.' },
    { bg: 'bg-amber-100', text: 'text-amber-700', title: 'WoundScan: Pencahayaan Terang', desc: 'Buka perban atau kain penutup luka sejenak sebelum mengambil foto. Pastikan pencahayaan terang merata sehingga tepi luka, kedalaman dasar luka, dan warna eksudat terlihat jelas oleh model deteksi klinis.' },
  ];
  return (
    <section aria-labelledby="photo-tips-title" className="space-y-6">
      <div className="space-y-2 text-left">
        <span className="text-xs font-bold text-sky-700 uppercase tracking-wide">Optimalisasi Akurasi AI</span>
        <h2 id="photo-tips-title" className="text-2xl font-extrabold text-navy-800 tracking-tight">Tips Pengambilan Foto Scanner</h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed">Kualitas citra sangat menentukan ketepatan ekstraksi OCR dan klasifikasi citra medis:</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tips.map((t) => (
          <FrostedGlassCard key={t.title} padding="p-6" className="space-y-3 text-left">
            <div className="flex items-center gap-2">
              <span className={`w-6 h-6 rounded-full ${t.bg} ${t.text} flex items-center justify-center shrink-0`}><CheckIcon size={14} /></span>
              <h3 className="text-sm font-bold text-navy-800">{t.title}</h3>
            </div>
            <p className="text-xs text-text-body leading-relaxed font-normal">{t.desc}</p>
          </FrostedGlassCard>
        ))}
      </div>
    </section>
  );
}

function PanduanEmergencyCta() {
  return (
    <div className="p-8 rounded-3xl bg-rose-600 text-white shadow-xl text-center space-y-4 max-w-3xl mx-auto">
      <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center mx-auto text-white"><PhoneIcon size={24} /></div>
      <h2 className="text-2xl font-black tracking-tight text-white">Darurat Medis?</h2>
      <p className="text-xs sm:text-sm text-rose-100 max-w-xl mx-auto leading-relaxed">Jika Anda atau orang di sekitar mengalami nyeri dada hebat, sesak napas berat, hilang kesadaran, atau perdarahan tak terkendali, jangan menunggu hasil analisis aplikasi. Segera hubungi nomor gawat darurat nasional:</p>
      <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
        <a href="tel:119" className="px-6 py-3 rounded-2xl bg-white text-rose-700 font-black text-base shadow-lg hover:bg-rose-50 active:scale-[0.98] transition-all flex items-center gap-2"><PhoneIcon size={18} /><span>Panggil 119 Sekarang</span></a>
        <a href="/sos" className="px-6 py-3 rounded-2xl bg-rose-700 text-white border border-rose-400 font-bold text-sm hover:bg-rose-800 active:scale-[0.98] transition-all"><span>Halaman Darurat SOS &amp; Profil ICE</span></a>
      </div>
    </div>
  );
}

export default function PanduanPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col">
      <PublicNavbar />
      <main className="flex-1 py-20 lg:py-28">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 space-y-20">
          <header className="text-center space-y-4 max-w-3xl mx-auto">
            <span className="inline-block text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-3 py-1 rounded-full">Pusat Panduan &amp; Edukasi Klinis</span>
            <h1 className="text-[clamp(2.7rem,5vw,4.8rem)] font-bold text-navy-800 tracking-[-0.05em] leading-[1.08]">Panduan Penggunaan BantuSehat</h1>
            <p className="text-sm sm:text-base text-text-body leading-relaxed">Pelajari langkah praktis penggunaan 6 modul klinis, standar pengambilan foto scanner medis (LabScan, DermaScan, WoundScan), serta pemahaman kode warna triase kegawatdaruratan berbasis KMK No. HK.01.07/MENKES/1186/2022.</p>
          </header>
          <PanduanTriaseSection />
          <PanduanModulesSection />
          <PanduanPhotoTipsSection />
          <PanduanEmergencyCta />
        </div>
      </main>
      <PublicFooter />
    </GlassBackdrop>
  );
}

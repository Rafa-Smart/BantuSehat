import { WorkspacePanel } from '@/presentation/workspace/workspace-panel';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { LegalHero } from '@/presentation/legal/legal-hero';
import { AlertTriangleIcon, CameraIcon, ChatIcon, CheckIcon, DocumentIcon, LocationIcon, RefreshIcon, PhoneIcon, ArrowRightIcon } from '@/presentation/components/icons';

export const metadata = {
  title: 'Panduan Penggunaan BantuSehat | MediCore AI',
  description: 'Cara memakai 6 fitur utama BantuSehat, tips memotret untuk pemindai, arti warna tingkat darurat, dan akses darurat 119.',
};

function PanduanTriaseSection() {
  return (
    <section aria-labelledby="triase-colors-title" className="space-y-6">
      <div className="space-y-2 text-left">
        <span className="text-xs font-bold text-sky-700 uppercase tracking-wide">Mengacu pada standar Kemenkes (KMK 1186/2022)</span>
        <h2 id="triase-colors-title" className="text-2xl font-extrabold text-navy-800 tracking-tight">Arti Warna Tingkat Darurat (Triase)</h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed">Saat Anda menceritakan keluhan, BantuSehat menandai seberapa mendesak kondisi Anda dengan salah satu dari 3 warna berikut:</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <WorkspacePanel className="p-6 space-y-4 border-l-4 border-l-rose-500 text-left">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-rose-100 text-rose-800">PRIORITAS 1</span>
            <span className="w-3 h-3 rounded-full bg-rose-500 animate-ping" />
          </div>
          <h3 className="text-lg font-bold text-navy-800">Merah: Darurat, Segera Ditangani</h3>
          <p className="text-xs text-text-body leading-relaxed font-normal">Kondisi yang bisa mengancam nyawa atau organ penting. Perlu pertolongan medis saat itu juga, jangan ditunda.</p>
          <div className="pt-2 border-t border-slate-200/70 text-xs text-rose-900 font-medium"><strong>Tanda Bahaya:</strong> Sesak napas berat, nyeri dada kiri yang menjalar ke punggung, pingsan atau sulit dibangunkan, perdarahan hebat, kejang.</div>
          <a href="/sos" className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 hover:text-rose-800 pt-1"><span>Buka Akses Darurat 119</span><ArrowRightIcon size={14} /></a>
        </WorkspacePanel>
        <WorkspacePanel className="p-6 space-y-4 border-l-4 border-l-amber-500 text-left">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800">PRIORITAS 2</span>
            <span className="w-3 h-3 rounded-full bg-amber-500" />
          </div>
          <h3 className="text-lg font-bold text-navy-800">Kuning: Perlu Diperiksa dalam Beberapa Jam</h3>
          <p className="text-xs text-text-body leading-relaxed font-normal">Kondisi yang bisa memburuk bila tidak ditangani dalam beberapa jam. Sebaiknya segera diperiksa di puskesmas atau klinik.</p>
          <div className="pt-2 border-t border-slate-200/70 text-xs text-amber-900 font-medium"><strong>Contoh:</strong> Demam tinggi lebih dari 3 hari, kurang cairan (dehidrasi) dengan muntah terus-menerus, sakit perut mendadak dan hebat, dugaan patah tulang tanpa luka terbuka.</div>
        </WorkspacePanel>
        <WorkspacePanel className="p-6 space-y-4 border-l-4 border-l-emerald-500 text-left">
          <div className="flex items-center justify-between">
            <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-emerald-100 text-emerald-800">PRIORITAS 3</span>
            <span className="w-3 h-3 rounded-full bg-emerald-500" />
          </div>
          <h3 className="text-lg font-bold text-navy-800">Hijau: Ringan, Bisa Dirawat di Rumah</h3>
          <p className="text-xs text-text-body leading-relaxed font-normal">Kondisi yang tidak mendesak. Biasanya cukup dirawat di rumah, mengikuti saran perawatan, dan memakai obat bebas yang terdaftar di BPOM.</p>
          <div className="pt-2 border-t border-slate-200/70 text-xs text-emerald-900 font-medium"><strong>Contoh:</strong> Batuk pilek biasa tanpa sesak napas, luka lecet ringan, ruam atau gatal ringan karena iritasi (dermatitis kontak), maag ringan.</div>
        </WorkspacePanel>
      </div>
    </section>
  );
}

function PanduanModulesSection() {
  const modules = [
    { icon: <ChatIcon size={18} />, bg: 'bg-sky-100', text: 'text-sky-700', title: 'Chat AI & Tingkat Darurat', sub: 'Bisa dipakai kapan saja, 24 jam', desc: 'Ceritakan keluhan Anda selengkap mungkin. AI menilai gejala berdasarkan panduan Kemenkes (KMK 1186), menanyakan tanda bahaya yang mungkin menyertai, lalu memberi tahu seberapa mendesak kondisi Anda beserta saran langkah awal.' },
    { icon: <DocumentIcon size={18} />, bg: 'bg-teal-100', text: 'text-teal-700', title: 'Baca Hasil Lab (LabScan)', sub: 'Penjelasan hasil laboratorium', desc: 'Unggah PDF atau foto lembar hasil lab Anda. Aplikasi membaca angka seperti darah rutin, kolesterol, dan gula darah, lalu menandai mana yang Tinggi, Normal, atau Rendah menurut standar yang dipakai Kemenkes (LOINC).' },
    { icon: <CameraIcon size={18} />, bg: 'bg-rose-100', text: 'text-rose-700', title: 'Cek Kulit (DermaScan)', sub: 'Cek awal bercak dan tahi lalat', desc: 'Foto bercak kulit atau tahi lalat yang Anda khawatirkan. AI memperkirakan tingkat risikonya dan menandai bagian foto yang paling diperhatikan, sebagai bekal sebelum Anda berkonsultasi ke dokter kulit.' },
    { icon: <AlertTriangleIcon size={18} />, bg: 'bg-amber-100', text: 'text-amber-700', title: 'Cek Luka (WoundScan)', sub: 'Penilaian luka & pertolongan pertama', desc: 'Foto luka bakar, luka robek, atau luka tusuk. Aplikasi memperkirakan luas luka dan tanda infeksi, lalu memberi panduan pertolongan pertama (P3K) agar luka tidak bertambah parah.' },
    { icon: <LocationIcon size={18} />, bg: 'bg-emerald-100', text: 'text-emerald-700', title: 'Cari Puskesmas, Apotek & Obat (Radar)', sub: 'Peta lokasi & cek obat resmi', desc: 'Temukan puskesmas, klinik, dan apotek terdekat di peta (OpenStreetMap). Cari nama obat untuk melihat nomor izin edar (NIE), kandungan, dan dosis umumnya dari data resmi BPOM.' },
    { icon: <RefreshIcon size={18} />, bg: 'bg-indigo-100', text: 'text-indigo-700', title: 'Catatan Pemeriksaan & Pengingat Obat', sub: 'Catatan sesuai Permenkes 24/2022 & alarm obat', desc: 'Setiap konsultasi otomatis dirangkum menjadi catatan pemeriksaan (SOAP: keluhan, hasil periksa, penilaian, rencana) yang bisa dicetak atau disimpan sebagai PDF. Anda juga bisa langsung memasang alarm minum obat agar pengobatan tidak terlewat.' },
  ];
  return (
    <section aria-labelledby="modules-guide-title" className="space-y-6">
      <div className="space-y-2 text-left">
        <span className="text-xs font-bold text-sky-700 uppercase tracking-wide">Kenali Fiturnya</span>
        <h2 id="modules-guide-title" className="text-2xl font-extrabold text-navy-800 tracking-tight">Cara Memakai 6 Fitur Utama</h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed">Berikut cara memakai setiap fitur BantuSehat sesuai kebutuhan Anda:</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {modules.map((m) => (
          <WorkspacePanel key={m.title} className="p-6 space-y-3 text-left">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-xl ${m.bg} ${m.text} flex items-center justify-center shrink-0`}>{m.icon}</div>
              <div><h3 className="text-base font-bold text-navy-800">{m.title}</h3><span className="text-[11px] text-text-muted">{m.sub}</span></div>
            </div>
            <p className="text-xs text-text-body leading-relaxed font-normal">{m.desc}</p>
          </WorkspacePanel>
        ))}
      </div>
    </section>
  );
}

function PanduanPhotoTipsSection() {
  const tips = [
    { bg: 'bg-teal-100', text: 'text-teal-700', title: 'Hasil Lab: Hindari Pantulan Cahaya', desc: 'Letakkan lembar hasil lab di permukaan yang rata. Jangan pakai lampu kilat (flash) karena menimbulkan pantulan cahaya. Pastikan semua nama pemeriksaan, angka, nilai normal, dan satuan terlihat tajam, tidak buram.' },
    { bg: 'bg-rose-100', text: 'text-rose-700', title: 'Kulit: Jarak 10-15 cm', desc: 'Arahkan kamera lurus menghadap bagian kulit, dengan jarak sekitar 10–15 cm. Gunakan cahaya matahari atau ruangan yang terang, dan jangan sampai bayangan tangan atau ponsel menutupi bagian yang difoto.' },
    { bg: 'bg-amber-100', text: 'text-amber-700', title: 'Luka: Gunakan Cahaya Terang', desc: 'Buka perban atau kain penutup luka sebentar sebelum memotret. Pastikan cahaya terang dan merata agar tepi luka, kedalaman luka, dan warna cairan luka terlihat jelas.' },
  ];
  return (
    <section aria-labelledby="photo-tips-title" className="space-y-6">
      <div className="space-y-2 text-left">
        <span className="text-xs font-bold text-sky-700 uppercase tracking-wide">Agar hasil lebih akurat</span>
        <h2 id="photo-tips-title" className="text-2xl font-extrabold text-navy-800 tracking-tight">Tips Memotret untuk Pemindai</h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed">Foto yang jelas membuat aplikasi lebih tepat membaca dan menilai gambar:</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {tips.map((t) => (
          <WorkspacePanel key={t.title} className="p-6 space-y-3 text-left">
            <div className="flex items-center gap-2">
              <span className={`w-6 h-6 rounded-full ${t.bg} ${t.text} flex items-center justify-center shrink-0`}><CheckIcon size={14} /></span>
              <h3 className="text-sm font-bold text-navy-800">{t.title}</h3>
            </div>
            <p className="text-xs text-text-body leading-relaxed font-normal">{t.desc}</p>
          </WorkspacePanel>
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
      <p className="text-xs sm:text-sm text-rose-100 max-w-xl mx-auto leading-relaxed">Jika Anda atau orang di dekat Anda mengalami nyeri dada hebat, sesak napas berat, pingsan, atau perdarahan yang tidak berhenti, jangan menunggu hasil dari aplikasi. Segera hubungi nomor darurat nasional:</p>
      <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
        <a href="tel:119" className="px-6 py-3 rounded-2xl bg-white text-rose-700 font-black text-base shadow-lg hover:bg-rose-50 active:scale-[0.98] transition-all flex items-center gap-2"><PhoneIcon size={18} /><span>Panggil 119 Sekarang</span></a>
        <a href="/sos" className="px-6 py-3 rounded-2xl bg-rose-700 text-white border border-rose-400 font-bold text-sm hover:bg-rose-800 active:scale-[0.98] transition-all"><span>Halaman Darurat SOS &amp; Kontak Darurat (ICE)</span></a>
      </div>
    </div>
  );
}

export default function PanduanPage() {
  return (
    <PublicDetailLayout footer>
      <div className="mx-auto mb-6 max-w-7xl sm:mb-8">
        <LegalHero
          eyebrow="Pusat Panduan & Edukasi Kesehatan"
          title="Panduan Penggunaan BantuSehat"
          intro="Langkah praktis memakai 6 fitur utama, tips memotret untuk pemindai (hasil lab, kulit, dan luka), serta arti warna tingkat darurat sesuai standar Kemenkes (KMK No. HK.01.07/MENKES/1186/2022)."
        />
      </div>
      <div className="mx-auto max-w-7xl space-y-8 sm:space-y-10">
      <PanduanTriaseSection />
      <PanduanModulesSection />
      <PanduanPhotoTipsSection />
      <PanduanEmergencyCta />
      </div>
    </PublicDetailLayout>
  );
}

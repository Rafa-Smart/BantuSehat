import { PageHero, PageKit, PageSection } from '@/presentation/landing/public-page-kit';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { AlertTriangleIcon, CameraIcon, ChatIcon, CheckIcon, DocumentIcon, LocationIcon, RefreshIcon, PhoneIcon, ArrowRightIcon } from '@/presentation/components/icons';

export const metadata = {
  title: 'Panduan Penggunaan BantuSehat | MediCore AI',
  description: 'Cara memakai 6 fitur utama BantuSehat, tips memotret untuk pemindai, arti warna tingkat darurat, dan akses darurat 119.',
};

function PanduanTriaseSection() {
  return (
    <PageSection
      id="triase-colors-title"
      kicker="Mengacu pada standar Kemenkes (KMK 1186/2022)"
      title="Arti Warna Tingkat Darurat (Triase)"
      lead="Saat Anda menceritakan keluhan, BantuSehat menandai seberapa mendesak kondisi Anda dengan salah satu dari 3 warna berikut:"
    >
      <div className="pk-grid pk-grid--3">
        <article className="pk-card pk-tone-red">
          <span className="pk-badge">PRIORITAS 1</span>
          <h3>Merah: Darurat, Segera Ditangani</h3>
          <p>Kondisi yang bisa mengancam nyawa atau organ penting. Perlu pertolongan medis saat itu juga, jangan ditunda.</p>
          <div className="pk-note"><strong>Tanda Bahaya:</strong> Sesak napas berat, nyeri dada kiri yang menjalar ke punggung, pingsan atau sulit dibangunkan, perdarahan hebat, kejang.</div>
          <a href="/sos" className="inline-flex items-center gap-1.5 text-sm font-semibold text-rose-700"><span>Buka Akses Darurat 119</span><ArrowRightIcon size={14} /></a>
        </article>
        <article className="pk-card pk-tone-amber">
          <span className="pk-badge">PRIORITAS 2</span>
          <h3>Kuning: Perlu Diperiksa dalam Beberapa Jam</h3>
          <p>Kondisi yang bisa memburuk bila tidak ditangani dalam beberapa jam. Sebaiknya segera diperiksa di puskesmas atau klinik.</p>
          <div className="pk-note"><strong>Contoh:</strong> Demam tinggi lebih dari 3 hari, kurang cairan (dehidrasi) dengan muntah terus-menerus, sakit perut mendadak dan hebat, dugaan patah tulang tanpa luka terbuka.</div>
        </article>
        <article className="pk-card pk-tone-green">
          <span className="pk-badge">PRIORITAS 3</span>
          <h3>Hijau: Ringan, Bisa Dirawat di Rumah</h3>
          <p>Kondisi yang tidak mendesak. Biasanya cukup dirawat di rumah, mengikuti saran perawatan, dan memakai obat bebas yang terdaftar di BPOM.</p>
          <div className="pk-note"><strong>Contoh:</strong> Batuk pilek biasa tanpa sesak napas, luka lecet ringan, ruam atau gatal ringan karena iritasi (dermatitis kontak), maag ringan.</div>
        </article>
      </div>
    </PageSection>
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
    <PageSection
      id="modules-guide-title"
      kicker="Kenali Fiturnya"
      title="Cara Memakai 6 Fitur Utama"
      lead="Berikut cara memakai setiap fitur BantuSehat sesuai kebutuhan Anda:"
    >
      <div className="pk-grid pk-grid--2">
        {modules.map((m) => (
          <article key={m.title} className="pk-card">
            <div className="flex items-center gap-3">
              <div className={`pk-icon ${m.bg} ${m.text}`}>{m.icon}</div>
              <div><h3>{m.title}</h3><small>{m.sub}</small></div>
            </div>
            <p>{m.desc}</p>
          </article>
        ))}
      </div>
    </PageSection>
  );
}

function PanduanPhotoTipsSection() {
  const tips = [
    { bg: 'bg-teal-100', text: 'text-teal-700', title: 'Hasil Lab: Hindari Pantulan Cahaya', desc: 'Letakkan lembar hasil lab di permukaan yang rata. Jangan pakai lampu kilat (flash) karena menimbulkan pantulan cahaya. Pastikan semua nama pemeriksaan, angka, nilai normal, dan satuan terlihat tajam, tidak buram.' },
    { bg: 'bg-rose-100', text: 'text-rose-700', title: 'Kulit: Jarak 10-15 cm', desc: 'Arahkan kamera lurus menghadap bagian kulit, dengan jarak sekitar 10–15 cm. Gunakan cahaya matahari atau ruangan yang terang, dan jangan sampai bayangan tangan atau ponsel menutupi bagian yang difoto.' },
    { bg: 'bg-amber-100', text: 'text-amber-700', title: 'Luka: Gunakan Cahaya Terang', desc: 'Buka perban atau kain penutup luka sebentar sebelum memotret. Pastikan cahaya terang dan merata agar tepi luka, kedalaman luka, dan warna cairan luka terlihat jelas.' },
  ];
  return (
    <PageSection
      id="photo-tips-title"
      kicker="Agar hasil lebih akurat"
      title="Tips Memotret untuk Pemindai"
      lead="Foto yang jelas membuat aplikasi lebih tepat membaca dan menilai gambar:"
    >
      <div className="pk-grid pk-grid--3">
        {tips.map((t) => (
          <article key={t.title} className="pk-card pk-card--tint">
            <div className="flex items-center gap-2.5">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${t.bg} ${t.text}`}><CheckIcon size={15} /></span>
              <h3 style={{ fontSize: '1.05rem' }}>{t.title}</h3>
            </div>
            <p>{t.desc}</p>
          </article>
        ))}
      </div>
    </PageSection>
  );
}

function PanduanEmergencyCta() {
  return (
    <aside className="pk-emergency">
      <div className="pk-icon" style={{ background: 'rgba(255,255,255,0.2)', color: '#fff' }}><PhoneIcon size={24} /></div>
      <h2>Darurat Medis?</h2>
      <p>Jika Anda atau orang di dekat Anda mengalami nyeri dada hebat, sesak napas berat, pingsan, atau perdarahan yang tidak berhenti, jangan menunggu hasil dari aplikasi. Segera hubungi nomor darurat nasional:</p>
      <div className="pk-actions">
        <a href="tel:119" className="pk-btn pk-btn--light"><PhoneIcon size={18} /><span>Panggil 119 Sekarang</span></a>
        <a href="/sos" className="pk-btn pk-btn--ghost"><span>Halaman Darurat SOS &amp; Kontak Darurat (ICE)</span></a>
      </div>
    </aside>
  );
}

export default function PanduanPage() {
  return (
    <PublicDetailLayout frame={false}>
      <PageKit>
        <PageHero
          title="Panduan Penggunaan BantuSehat"
          intro="Pusat Panduan & Edukasi Kesehatan: cara memakai fitur utama, tips memotret untuk pemindai, dan arti warna tingkat darurat."
          art="kaca-pembesar"
        />
        <PanduanTriaseSection />
        <PanduanModulesSection />
        <PanduanPhotoTipsSection />
        <PanduanEmergencyCta />
      </PageKit>
    </PublicDetailLayout>
  );
}

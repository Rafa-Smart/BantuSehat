import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { AlertTriangleIcon, CheckIcon, PhoneIcon, ArrowRightIcon } from '@/presentation/components/icons';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicNavbar } from '@/presentation/landing/public-navbar';

export const metadata = {
  title: 'Disclaimer Medis & Batas Tanggung Jawab | BantuSehat MediCore AI',
  description:
    'Pernyataan batas tanggung jawab klinis, status CDSS non-diagnosis, regulasi KMK 1186 & BPOM, dan protokol kegawatdaruratan 119 pada platform BantuSehat.',
};

export default function DisclaimerMedisPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col">
      <PublicNavbar />

      <main className="flex-1 py-20 lg:py-28">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Header Disclaimer */}
          <header className="space-y-4 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              <span>Standar Keselamatan Pasien &amp; Etika Medis</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-navy-800 tracking-tight leading-tight">
              Disclaimer Medis &amp; Batas Tanggung Jawab
            </h1>
            <p className="text-sm sm:text-base text-text-body leading-relaxed">
              Mohon membaca pernyataan ini dengan saksama sebelum menggunakan layanan BantuSehat (MediCore AI).
              Penggunaan platform ini tunduk pada batas-batas klinis, etika kedokteran, dan regulasi
              kesehatan yang berlaku di Republik Indonesia.
            </p>
          </header>

          {/* Kotak Peringatan Darurat Utama */}
          <div className="p-6 rounded-2xl bg-rose-50 border-2 border-rose-300 text-left space-y-3">
            <div className="flex items-center gap-2.5 text-rose-800">
              <AlertTriangleIcon size={20} className="text-rose-600 shrink-0" />
              <h2 className="text-base font-extrabold uppercase tracking-wide">
                Protokol Kegawatdaruratan 119
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-rose-950 leading-relaxed font-normal">
              Aplikasi ini <strong>TIDAK DIRANCANG</strong> untuk menangani situasi gawat darurat yang mengancam nyawa.
              Jika Anda, anggota keluarga, atau orang di sekitar mengalami nyeri dada menjalar, sesak napas berat,
              hilang kesadaran mendadak, tanda stroke (kelemahan sebelah anggota gerak / bicara pelo), kejang,
              atau perdarahan hebat, <strong>SEGERA HUBUNGI 119</strong> atau kunjungi{' '}
              <strong>Instalasi Gawat Darurat (IGD)</strong> rumah sakit terdekat detik ini juga.
            </p>
            <div className="pt-1 flex flex-wrap gap-3">
              <a
                href="tel:119"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-rose-600 text-white font-bold text-xs hover:bg-rose-700 active:scale-[0.98] transition-all"
              >
                <PhoneIcon size={14} />
                <span>Panggil 119 Sekarang</span>
              </a>
              <a
                href="/sos"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-rose-300 text-rose-700 font-bold text-xs hover:bg-rose-50 active:scale-[0.98] transition-all"
              >
                <span>Buka Rute &amp; Kontak Darurat</span>
                <ArrowRightIcon size={14} />
              </a>
            </div>
          </div>

          {/* Seksi 1: Status CDSS & Non-Diagnosis */}
          <section className="space-y-4 text-left">
            <h2 className="text-xl font-bold text-navy-800">
              1. Status Clinical Decision Support System (CDSS)
            </h2>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
              HEALTY adalah sistem pendukung keputusan klinis digital (Clinical Decision Support System / CDSS)
              yang memanfaatkan model kecerdasan buatan untuk membantu skrining awal, stratifikasi triase, dan
              edukasi kesehatan masyarakat.
            </p>
            <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-sky-500">
              <h3 className="font-bold text-sm text-navy-800">
                Bukan Pengganti Diagnosis Dokter
              </h3>
              <p className="text-xs text-text-muted leading-relaxed font-normal">
                Seluruh luaran teks chatbot, interpretasi normalisasi laboratorium LabScan, peta panas Grad-CAM
                DermaScan, dan evaluasi luka WoundScan <strong>BUKAN</strong> merupakan diagnosis medis definitif,
                prognosis resmi, atau instruksi terapi final. Seluruh analisis bersifat edukatif dan indikatif
                guna membantu tenaga medis di fasilitas kesehatan primer.
              </p>
            </FrostedGlassCard>
          </section>

          {/* Seksi 2: Akreditasi KMK 1186 & BPOM PIONAS */}
          <section className="space-y-4 text-left">
            <h2 className="text-xl font-bold text-navy-800">
              2. Standar Regulasi KMK 1186 &amp; BPOM
            </h2>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
              Meskipun HEALTY mengacu secara ketat pada regulasi resmi Kementerian Kesehatan RI:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FrostedGlassCard padding="p-5" className="space-y-2">
                <div className="flex items-center gap-2 text-navy-800 font-bold text-sm">
                  <CheckIcon size={16} className="text-sky-600" />
                  <span>KMK No. HK.01.07/MENKES/1186/2022</span>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Panduan Praktik Klinis Dokter di Faskes Tingkat Pertama (FKTP) digunakan sebagai basis bukti logika triase.
                </p>
              </FrostedGlassCard>

              <FrostedGlassCard padding="p-5" className="space-y-2">
                <div className="flex items-center gap-2 text-navy-800 font-bold text-sm">
                  <CheckIcon size={16} className="text-emerald-600" />
                  <span>BPOM PIONAS</span>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Pusat Informasi Obat Nasional Badan POM RI digunakan sebagai referensi katalog obat bebas resmi dan NIE.
                </p>
              </FrostedGlassCard>
            </div>
            <p className="text-xs text-text-muted leading-relaxed pt-1">
              Setiap keputusan mengonsumsi atau menghentikan obat keras (lingkaran merah / bertanda K) harus
              melalui resep dan supervisi dokter serta apoteker berizin.
            </p>
          </section>

          {/* Seksi 3: Batas Tanggung Jawab Hukum */}
          <section className="space-y-4 text-left">
            <h2 className="text-xl font-bold text-navy-800">
              3. Batasan Tanggung Jawab Hukum
            </h2>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
              Pengembang platform BantuSehat, dewan juri Traspac Competition 2027, dan pihak terafiliasi tidak
              bertanggung jawab atas segala kerugian materiil, cedera fisik, perburukan penyakit, atau kematian
              yang disebabkan oleh:
            </p>
            <ul className="list-disc list-inside space-y-2 text-xs sm:text-sm text-text-body pl-2">
              <li>Pengambilan keputusan medis mandiri tanpa konsultasi langsung ke dokter atau rumah sakit.</li>
              <li>Keterlambatan mencari pertolongan medis darurat karena menunggu hasil analisis AI.</li>
              <li>Ketidaktepatan analisis yang diakibatkan oleh foto buram, teks terpotong, atau informasi palsu yang diinputkan pengguna.</li>
              <li>Gangguan jaringan seluler atau keterbatasan satelit GPS saat penentuan faskes terdekat.</li>
            </ul>
          </section>

          {/* Footer Persetujuan */}
          <div className="p-4 rounded-xl bg-slate-100 text-center text-xs text-text-muted">
            Dengan terus mengakses dan menggunakan layanan BantuSehat, Anda menyatakan telah membaca, memahami,
            dan menyetujui seluruh ketentuan dalam Disclaimer Medis ini.
          </div>
        </div>
      </main>

      <PublicFooter />
    </GlassBackdrop>
  );
}

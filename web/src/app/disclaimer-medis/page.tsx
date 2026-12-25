import { WorkspacePanel } from '@/presentation/workspace/workspace-panel';
import { PublicDetailLayout } from '@/presentation/landing/public-detail-layout';
import { WorkspacePageHeader } from '@/presentation/workspace/workspace-page-header';
import { AlertTriangleIcon, CheckIcon, PhoneIcon, ArrowRightIcon } from '@/presentation/components/icons';

export const metadata = {
  title: 'Disclaimer Medis & Batas Tanggung Jawab | BantuSehat MediCore AI',
  description:
    'Pernyataan batas tanggung jawab klinis, status CDSS non-diagnosis, regulasi KMK 1186 & BPOM, dan protokol kegawatdaruratan 119 pada platform BantuSehat.',
};

export default function DisclaimerMedisPage() {
  return (
    <PublicDetailLayout footer>
      <WorkspacePageHeader
        title="Disclaimer Medis &amp; Batas Tanggung Jawab"
        eyebrow="Standar Keselamatan Pasien &amp; Etika Medis"
        description="Mohon membaca pernyataan ini dengan saksama sebelum menggunakan layanan BantuSehat (MediCore AI). Penggunaan platform ini tunduk pada batas-batas klinis, etika kedokteran, dan regulasi kesehatan yang berlaku di Republik Indonesia."
      />
      <div className="mx-auto max-w-5xl space-y-8 sm:space-y-10">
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
          BantuSehat adalah sistem pendukung keputusan klinis digital (Clinical Decision Support System / CDSS)
          yang memanfaatkan kecerdasan buatan untuk membantu skrining awal, memilah tingkat kedaruratan, dan
          edukasi kesehatan masyarakat.
        </p>
        <WorkspacePanel className="p-5 space-y-2 border-l-4 border-l-sky-500">
          <h3 className="font-bold text-sm text-navy-800">
            Bukan Pengganti Diagnosis Dokter
          </h3>
          <p className="text-xs text-text-muted leading-relaxed font-normal">
            Seluruh jawaban chatbot, hasil baca lab (LabScan), tanda area yang diperhatikan pada foto kulit
            (DermaScan), dan penilaian luka (WoundScan) <strong>BUKAN</strong> diagnosis medis yang pasti,
            prognosis resmi, atau instruksi pengobatan final. Seluruh hasil hanya bersifat edukasi dan
            perkiraan awal untuk membantu tenaga medis di fasilitas kesehatan tingkat pertama.
          </p>
        </WorkspacePanel>
      </section>

      {/* Seksi 2: Akreditasi KMK 1186 & BPOM PIONAS */}
      <section className="space-y-4 text-left">
        <h2 className="text-xl font-bold text-navy-800">
          2. Standar Regulasi KMK 1186 &amp; BPOM
        </h2>
        <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
          Meskipun BantuSehat mengacu secara ketat pada regulasi resmi Kementerian Kesehatan RI:
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <WorkspacePanel className="p-5 space-y-2">
            <div className="flex items-center gap-2 text-navy-800 font-bold text-sm">
              <CheckIcon size={16} className="text-sky-600" />
              <span>KMK No. HK.01.07/MENKES/1186/2022</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Panduan Praktik Klinis Dokter di Fasilitas Kesehatan Tingkat Pertama digunakan sebagai dasar logika pemilahan tingkat kedaruratan.
            </p>
          </WorkspacePanel>

          <WorkspacePanel className="p-5 space-y-2">
            <div className="flex items-center gap-2 text-navy-800 font-bold text-sm">
              <CheckIcon size={16} className="text-emerald-600" />
              <span>BPOM PIONAS</span>
            </div>
            <p className="text-xs text-text-muted leading-relaxed">
              Pusat Informasi Obat Nasional Badan POM RI digunakan sebagai referensi katalog obat bebas resmi dan NIE.
            </p>
          </WorkspacePanel>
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
    </PublicDetailLayout>
  );
}

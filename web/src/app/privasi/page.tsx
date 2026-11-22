import { FrostedGlassCard } from '@/presentation/components/frosted-glass-card';
import { GlassBackdrop } from '@/presentation/components/glass-backdrop';
import { CheckIcon, DocumentIcon, AlertTriangleIcon } from '@/presentation/components/icons';
import { PublicFooter } from '@/presentation/landing/public-footer';
import { PublicNavbar } from '@/presentation/landing/public-navbar';

export const metadata = {
  title: 'Kebijakan Privasi | HEALTY MediCore AI',
  description:
    'Kebijakan perlindungan data pribadi dan data kesehatan pasien sesuai UU PDP No. 27/2022 pada platform HEALTY.',
};

export default function PrivasiPage() {
  return (
    <GlassBackdrop className="flex min-h-dvh flex-col">
      <PublicNavbar />

      <main className="flex-1 py-10 lg:py-16">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          {/* Header Regulasi */}
          <header className="space-y-4 text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-800 border border-sky-300">
              <span className="w-2 h-2 rounded-full bg-sky-500" />
              <span>Regulasi Resmi UU PDP No. 27/2022</span>
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-navy-800 tracking-tight leading-tight">
              Kebijakan Privasi
            </h1>
            <p className="text-sm sm:text-base text-text-body leading-relaxed">
              Platform HEALTY (MediCore AI) berkomitmen penuh melindungi hak asasi dan privasi data
              pribadi serta data spesifik kesehatan seluruh pengguna sesuai amanat Undang-Undang Republik
              Indonesia Nomor 27 Tahun 2022 tentang Perlindungan Data Pribadi (UU PDP No. 27/2022).
            </p>
          </header>

          {/* Seksi 1: Dasar Hukum & Prinsip Pemrosesan */}
          <section className="space-y-4 text-left">
            <h2 className="text-xl font-bold text-navy-800">
              1. Prinsip Pemrosesan Data Pribadi Kesehatan
            </h2>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
              Data medis (rekam konsultasi triase, citra lesi/luka, hasil laboratorium) tergolong sebagai
              <strong> Data Pribadi yang Bersifat Spesifik</strong> sesuai Pasal 4 ayat (2) UU PDP. Kami
              hanya memproses data Anda dengan dasar persetujuan eksplisit yang sah (explicit consent)
              yang terekam dengan timestamp dan versi persetujuan resmi.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <FrostedGlassCard padding="p-5" className="space-y-2">
                <div className="flex items-center gap-2 text-sky-700 font-bold text-sm">
                  <CheckIcon size={16} />
                  <span>Sanitasi Log Zero-PII</span>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Semua koordinat GPS, NIK, dan keluhan teks otomatis disanitasi sebelum dicatat dalam log server sistem.
                </p>
              </FrostedGlassCard>

              <FrostedGlassCard padding="p-5" className="space-y-2">
                <div className="flex items-center gap-2 text-emerald-700 font-bold text-sm">
                  <CheckIcon size={16} />
                  <span>Enkripsi Transit TLS 1.3</span>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Seluruh transmisi data antara browser, aplikasi mobile, dan backend dilindungi enkripsi standar militer TLS 1.3.
                </p>
              </FrostedGlassCard>
            </div>
          </section>

          {/* Seksi 2: Hak Subjek Data Pasien */}
          <section className="space-y-4 text-left">
            <h2 className="text-xl font-bold text-navy-800">
              2. Hak Subjek Data Pasien
            </h2>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
              Berdasarkan Bab IV UU PDP, sebagai subjek data Anda memiliki hak-hak fundamental berikut:
            </p>
            <ul className="space-y-3 pt-1">
              <li className="flex items-start gap-3 p-4 rounded-xl bg-white/60 border border-white text-xs sm:text-sm">
                <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                  01
                </span>
                <div>
                  <strong className="text-navy-800 block text-sm">
                    Hak Mengakses &amp; Memperoleh Salinan Data
                  </strong>
                  <span className="text-text-muted leading-relaxed text-xs">
                    Anda berhak meminta salinan data riwayat rekam medis SOAP, riwayat skrining foto, dan log kepatuhan obat Anda dalam format terstruktur yang dapat dibaca mesin.
                  </span>
                </div>
              </li>

              <li className="flex items-start gap-3 p-4 rounded-xl bg-white/60 border border-white text-xs sm:text-sm">
                <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                  02
                </span>
                <div>
                  <strong className="text-navy-800 block text-sm">
                    Hak Memperbaiki &amp; Memperbarui Data
                  </strong>
                  <span className="text-text-muted leading-relaxed text-xs">
                    Anda berhak memperbarui informasi profil, alergi obat, dan kontak darurat (ICE) kapan pun terjadi perubahan kondisi fisik.
                  </span>
                </div>
              </li>

              <li className="flex items-start gap-3 p-4 rounded-xl bg-white/60 border border-white text-xs sm:text-sm">
                <span className="w-6 h-6 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 font-bold text-xs mt-0.5">
                  03
                </span>
                <div>
                  <strong className="text-navy-800 block text-sm">
                    Hak Menarik Kembali Persetujuan
                  </strong>
                  <span className="text-text-muted leading-relaxed text-xs">
                    Anda berhak menarik persetujuan pemrosesan data kesehatan melalui menu Pengaturan Privasi di dalam aplikasi tanpa dikenakan biaya atau penalti.
                  </span>
                </div>
              </li>
            </ul>
          </section>

          {/* Seksi 3: Penghapusan Akun Berjenjang */}
          <section className="space-y-4 text-left">
            <h2 className="text-xl font-bold text-navy-800">
              3. Penghapusan Akun Berjenjang
            </h2>
            <p className="text-xs sm:text-sm text-text-body leading-relaxed font-normal">
              HEALTY menerapkan mekanisme pemusnahan data otomatis 4 tahap berjenjang ketika Anda
              mengajukan permohonan hapus akun:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-rose-500">
                <div className="flex items-center gap-2">
                  <DocumentIcon size={16} className="text-rose-600" />
                  <h3 className="font-bold text-sm text-navy-800">
                    Pemusnahan Berkas Scan
                  </h3>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Seluruh file citra hasil scan (LabScan, foto lesi kulit DermaScan, dan WoundScan) dimusnahkan secara permanen dari server bucket terenkripsi.
                </p>
              </FrostedGlassCard>

              <FrostedGlassCard padding="p-5" className="space-y-2 border-l-4 border-l-indigo-500">
                <div className="flex items-center gap-2">
                  <DocumentIcon size={16} className="text-indigo-600" />
                  <h3 className="font-bold text-sm text-navy-800">
                    Pemusnahan Rekam Medis SOAP
                  </h3>
                </div>
                <p className="text-xs text-text-muted leading-relaxed">
                  Seluruh transkrip konsultasi triase chatbot, ringkasan rekam medis elektronik SOAP, dan jadwal pengingat obat dihapus permanen dari PostgreSQL.
                </p>
              </FrostedGlassCard>
            </div>
          </section>

          {/* Seksi 4: Kontak Tim Perlindungan Data */}
          <div className="p-6 rounded-2xl bg-slate-100 border border-slate-200 text-left space-y-2">
            <div className="flex items-center gap-2">
              <AlertTriangleIcon size={16} className="text-sky-700" />
              <h3 className="text-sm font-bold text-navy-800">
                Petugas Perlindungan Data (Data Protection Officer)
              </h3>
            </div>
            <p className="text-xs text-text-muted leading-relaxed font-normal">
              Untuk menyampaikan pertanyaan, permohonan ekspor data, atau pengaduan pelanggaran privasi data,
              Anda dapat menghubungi tim legal dan kepatuhan privasi kami melalui email:
              <strong className="text-navy-800"> privasi@healty.id</strong> atau melalui menu Pengaturan di aplikasi.
            </p>
          </div>
        </div>
      </main>

      <PublicFooter />
    </GlassBackdrop>
  );
}

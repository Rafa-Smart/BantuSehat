import { FrostedGlassCard } from '../components/frosted-glass-card';

export interface WorkflowSectionProps {
  highContrast?: boolean;
  className?: string;
}

const STEPS = [
  {
    step: '01',
    title: 'Masuk & Persetujuan Privasi',
    desc: 'Daftar akun via email dan verifikasi persetujuan pemrosesan data kesehatan sesuai UU PDP No. 27/2022.',
    colorClass: 'text-sky-600 bg-sky-100',
  },
  {
    step: '02',
    title: 'Konsultasi Triase atau Pindai',
    desc: 'Ceritakan keluhan pada chatbot triase atau unggah foto dokumen lab, lesi kulit, dan luka terbuka.',
    colorClass: 'text-teal-600 bg-teal-100',
  },
  {
    step: '03',
    title: 'Analisis Klinis & Radar Faskes',
    desc: 'Terima rekomendasi medis terakreditasi KMK 1186, cek obat resmi BPOM, dan temukan rute faskes terdekat.',
    colorClass: 'text-emerald-600 bg-emerald-100',
  },
  {
    step: '04',
    title: 'Simpan SOAP & Jadwal Alarm',
    desc: 'Ekspor lembar rekam medis elektronik standar Permenkes 24/2022 dan jadwalkan pengingat minum obat 1-ketuk.',
    colorClass: 'text-indigo-600 bg-indigo-100',
  },
];

export function WorkflowSection({
  highContrast = false,
  className = '',
}: WorkflowSectionProps) {
  return (
    <section
      id="cara-pakai"
      aria-label="Cara pakai HEALTY 4 langkah"
      className={`py-12 lg:py-20 ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header Seksi */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-3 py-1 rounded-full">
            Alur Praktis
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-800 tracking-tight">
            Cara Pakai HEALTY
          </h2>
          <p className="text-sm sm:text-base text-text-body leading-relaxed">
            Empat langkah terstruktur dari skrining keluhan awal hingga ekspor rekam medis dan
            pemantauan kepatuhan minum obat harian.
          </p>
        </div>

        {/* 4 Langkah Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {STEPS.map((item) => (
            <FrostedGlassCard
              key={item.step}
              highContrast={highContrast}
              padding="p-6"
              className="flex flex-col justify-between space-y-5 text-left"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center font-black text-lg ${item.colorClass}`}
                >
                  {item.step}
                </span>
                <span className="text-[11px] font-bold text-text-muted">
                  Langkah {item.step}
                </span>
              </div>

              <div className="space-y-2">
                <h3 className="text-[16px] font-bold text-navy-800 leading-snug">
                  {item.title}
                </h3>
                <p className="text-xs text-text-body leading-relaxed font-normal">
                  {item.desc}
                </p>
              </div>
            </FrostedGlassCard>
          ))}
        </div>
      </div>
    </section>
  );
}

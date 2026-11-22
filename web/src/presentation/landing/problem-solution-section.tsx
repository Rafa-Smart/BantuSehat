import { FrostedGlassCard } from '../components/frosted-glass-card';
import { AlertTriangleIcon, CheckIcon } from '../components/icons';

export interface ProblemSolutionSectionProps {
  highContrast?: boolean;
  className?: string;
}

const COMPARISONS = [
  {
    problemTitle: 'Antrean Panjang & Triase Lambat',
    problemDesc:
      'Pasien menunggu tanpa kepastian tingkat kegawatan di faskes primer, meningkatkan risiko perburukan kondisi darurat.',
    solutionTitle: 'Triase Instan KMK 1186/2022',
    solutionDesc:
      'Klasifikasi otomatis 3 tingkat (Merah, Kuning, Hijau) berdasar KMK No. HK.01.07/MENKES/1186/2022 dengan deteksi dini tanda bahaya.',
  },
  {
    problemTitle: 'Rekam Medis Tercecer',
    problemDesc:
      'Resep kertas dan dokumen laboratorium sering hilang, terfragmentasi antar klinik, atau tidak terstandarisasi.',
    solutionTitle: 'SOAP Standar Permenkes 24/2022',
    solutionDesc:
      'Pembuatan otomatis ringkasan SOAP digital dan normalisasi nilai lab LOINC standar Kemenkes RI, siap cetak dan diekspor.',
  },
  {
    problemTitle: 'Ketidakpastian Stok Obat & Faskes',
    problemDesc:
      'Kesulitan mencari apotek yang memiliki izin edar obat resmi atau faskes terdekat yang masih melayani di malam hari.',
    solutionTitle: 'Radar GPS & Verifikasi BPOM',
    solutionDesc:
      'Pemetaan spasial fasilitas kesehatan OpenStreetMap terdekat dengan pencarian katalog NIE resmi BPOM PIONAS dan akses darurat 119.',
  },
];

export function ProblemSolutionSection({
  highContrast = false,
  className = '',
}: ProblemSolutionSectionProps) {
  return (
    <section
      id="masalah-solusi"
      aria-label="Tantangan faskes dan solusi HEALTY"
      className={`py-12 lg:py-20 ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
        {/* Header Seksi */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <span className="inline-block text-xs font-bold uppercase tracking-wider text-sky-700 bg-sky-100 px-3 py-1 rounded-full">
            Tantangan Nyata Kesehatan
          </span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-navy-800 tracking-tight">
            Mengapa HEALTY Hadir?
          </h2>
          <p className="text-sm sm:text-base text-text-body leading-relaxed">
            Menjembatani keterbatasan akses faskes primer dengan asisten klinis cerdas yang
            patuh regulasi Kementerian Kesehatan Republik Indonesia.
          </p>
        </div>

        {/* Grid Komparasi Masalah vs Solusi */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {COMPARISONS.map((item, idx) => (
            <FrostedGlassCard
              key={idx}
              highContrast={highContrast}
              padding="p-6"
              className="flex flex-col justify-between space-y-6"
            >
              {/* Sisi Masalah */}
              <div className="space-y-2.5 pb-5 border-b border-slate-200/80">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                    <AlertTriangleIcon size={12} />
                  </span>
                  <span className="text-[11px] font-bold text-rose-700 uppercase tracking-wide">
                    Tantangan
                  </span>
                </div>
                <h3 className="text-[15px] font-bold text-navy-800 leading-snug">
                  {item.problemTitle}
                </h3>
                <p className="text-xs text-text-muted leading-relaxed">
                  {item.problemDesc}
                </p>
              </div>

              {/* Sisi Solusi */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <CheckIcon size={12} />
                  </span>
                  <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wide">
                    Solusi HEALTY
                  </span>
                </div>
                <h3 className="text-[15px] font-bold text-navy-800 leading-snug">
                  {item.solutionTitle}
                </h3>
                <p className="text-xs text-text-body leading-relaxed font-normal">
                  {item.solutionDesc}
                </p>
              </div>
            </FrostedGlassCard>
          ))}
        </div>

        {/* Footer Seksi */}
        <div className="p-4 rounded-2xl bg-sky-50 border border-sky-200 text-center max-w-2xl mx-auto">
          <p className="text-xs font-semibold text-sky-900">
            Solusi Nyata Faskes Primer: Mengurangi beban antrean hingga 40% dan mempercepat
            skrining rujukan ke IGD secara akurat.
          </p>
        </div>
      </div>
    </section>
  );
}

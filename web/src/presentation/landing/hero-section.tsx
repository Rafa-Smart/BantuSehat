import { FrostedGlassCard } from '../components/frosted-glass-card';
import { ArrowRightIcon, CheckIcon, LocationIcon } from '../components/icons';

export interface HeroSectionProps {
  highContrast?: boolean;
  className?: string;
}

export function HeroSection({
  highContrast = false,
  className = '',
}: HeroSectionProps) {
  return (
    <section
      aria-label="Pengantar HEALTY"
      className={`relative overflow-hidden pt-10 pb-16 lg:pt-16 lg:pb-24 ${className}`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        {/* Kolom Kiri: Salinan Hero & Tombol Aksi */}
        <div className="lg:col-span-7 space-y-6 text-left">
          {/* Eyebrow Tag Akreditasi */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold bg-sky-100 text-navy-800 border border-sky-300 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
            <span>Inovasi Kesehatan Traspac 2027 • KMK 1186 & BPOM</span>
          </div>

          {/* Judul Utama */}
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black text-navy-800 tracking-tight leading-tight">
            Asisten Triase & Skrining Klinis Terakreditasi AI
          </h1>

          {/* Subjudul Regulasi & Akreditasi */}
          <p className="text-base sm:text-lg text-text-body font-normal leading-relaxed max-w-2xl">
            Didukung KMK No. HK.01.07/MENKES/1186/2022, BPOM PIONAS, dan Permenkes No. 24/2022.
            Membantu faskes dan pasien dengan skrining cepat, normalisasi lab LOINC, evaluasi luka, dan darurat 119.
          </p>

          {/* CTA Ganda */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <a
              href="/app"
              className="px-6 py-3.5 rounded-[18px] bg-navy-800 text-white font-bold text-sm shadow-md hover:bg-navy-900 active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <span>Buka Aplikasi</span>
              <ArrowRightIcon size={18} />
            </a>

            <a
              href="/apk/healty.apk"
              className="px-5 py-3.5 rounded-[18px] border border-slate-300 text-text-main font-bold text-sm hover:bg-slate-100 active:scale-[0.98] transition-all flex items-center gap-2"
            >
              <span>Unduh APK Android</span>
            </a>
          </div>

          {/* 3 Pilar Kepercayaan Klinis */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t border-slate-200/80">
            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                <CheckIcon size={12} />
              </div>
              <div>
                <span className="block text-xs font-bold text-navy-800">
                  UU PDP No. 27/2022
                </span>
                <span className="block text-[11px] text-text-muted leading-tight mt-0.5">
                  Persetujuan & Sanitasi PII
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 mt-0.5">
                <CheckIcon size={12} />
              </div>
              <div>
                <span className="block text-xs font-bold text-navy-800">
                  Standar Kemenkes RI
                </span>
                <span className="block text-[11px] text-text-muted leading-tight mt-0.5">
                  RME & SOAP Elektronik
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5">
              <div className="w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 mt-0.5">
                <CheckIcon size={12} />
              </div>
              <div>
                <span className="block text-xs font-bold text-navy-800">
                  Akses Faskes Primer
                </span>
                <span className="block text-[11px] text-text-muted leading-tight mt-0.5">
                  100% Bebas Biaya Pasien
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Mockup Kartu Simulasi Triase Interaktif */}
        <div className="lg:col-span-5">
          <FrostedGlassCard
            enableDoubleBezel
            highContrast={highContrast}
            padding="p-5"
            className="shadow-xl"
          >
            {/* Header Mockup */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-200/80">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-navy-800">
                  Simulasi Triase • MediCore AI
                </span>
              </div>
              <span className="text-[10px] font-semibold bg-sky-100 text-sky-800 px-2 py-0.5 rounded-full">
                Terakreditasi
              </span>
            </div>

            {/* Vital Signs Row */}
            <div className="my-3 px-3 py-2 rounded-xl bg-slate-100/70 flex items-center justify-between text-[11px] font-semibold text-text-body">
              <span>SpO2: 98%</span>
              <span>•</span>
              <span>Nadi: 76 bpm</span>
              <span>•</span>
              <span>Suhu: 37.2°C</span>
            </div>

            {/* Urgency Badge & Kondisi */}
            <div className="space-y-2 text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-300">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                <span>Kuning (Observasi Prioritas 2)</span>
              </div>

              <h2 className="text-base font-bold text-navy-800 leading-snug">
                Faringitis Akut{' '}
                <span className="text-xs font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full border border-sky-200">
                  KMK 1186/2022
                </span>
              </h2>

              <p className="text-xs leading-relaxed text-text-body">
                Keluhan radang tenggorokan derajat ringan-sedang. Terapi antipiretik parasetamol
                sesuai dosis standar <strong className="text-navy-800">[BPOM PIONAS]</strong>.
              </p>
            </div>

            {/* Rekomendasi Cepat */}
            <div className="mt-4 pt-3 border-t border-slate-200/70 space-y-2">
              <div className="flex items-center justify-between p-2 rounded-xl bg-white/70 border border-white text-xs">
                <span className="font-semibold text-text-main">
                  Jadwalkan Pengingat Obat
                </span>
                <span className="text-[11px] font-bold text-sky-600">
                  3x Sehari (Tepat Waktu)
                </span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-white/70 border border-white text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-text-main">
                  <LocationIcon size={14} className="text-sky-600" />
                  Apotek & Faskes Terdekat
                </span>
                <span className="text-[11px] font-bold text-emerald-600">
                  450 meter
                </span>
              </div>
            </div>
          </FrostedGlassCard>
        </div>
      </div>
    </section>
  );
}

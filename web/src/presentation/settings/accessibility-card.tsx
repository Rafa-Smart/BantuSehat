'use client';

import { TuneIcon } from '../components/icons';

interface AccessibilityCardProps {
  highContrast: boolean;
  onToggleHighContrast?: () => void;
}

export function AccessibilityCard({ highContrast, onToggleHighContrast }: AccessibilityCardProps) {
  return (
        <section
          id="aksesibilitas-privasi"
          aria-labelledby="accessibility-heading"
          className="settings-card lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between"
        >
      <div>
        <div className="flex items-center gap-2.5 mb-2">
          <div className="w-8 h-8 rounded-xl bg-[#eaf6f7] text-[#0d6873] flex items-center justify-center">
            <TuneIcon size={18} />
          </div>
          <h3 id="accessibility-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
            Aksesibilitas &amp; Tampilan
          </h3>
        </div>
        <p className="text-xs text-[#526e7b] mb-5 leading-relaxed">
          Pengaturan kenyamanan visual membaca hasil pemeriksaan awal, dirancang ramah untuk lansia.
        </p>

        <div className="space-y-3.5">
          <div className="settings-tile flex items-center justify-between gap-4 p-4">
            <div>
              <h4 className="text-sm font-bold text-[#0b2d3d]">Mode Kontras Tinggi</h4>
              <p className="text-xs text-[#526e7b] mt-0.5 leading-relaxed">
                Mempertegas garis batas, teks hitam pekat, dan menghilangkan transparansi untuk kemudahan membaca.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={highContrast}
              aria-label="Mode Kontras Tinggi"
              onClick={onToggleHighContrast}
              className={`w-12 h-7 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                highContrast ? 'bg-[#0d6873]' : 'bg-[#cbd8df]'
              }`}
            >
              <span
                className={`bg-white w-5 h-5 rounded-full shadow-sm transform transition-transform ${
                  highContrast ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="settings-tile flex items-center justify-between gap-4 p-4">
            <div>
              <h4 className="text-sm font-bold text-[#0b2d3d]">Pengingat Jadwal Obat Suara</h4>
              <p className="text-xs text-[#526e7b] mt-0.5 leading-relaxed">
                Bunyikan notifikasi prioritas tinggi saat waktu minum obat dan perawatan luka tiba.
              </p>
            </div>
            <span className="shrink-0 text-xs font-extrabold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              Aktif
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}

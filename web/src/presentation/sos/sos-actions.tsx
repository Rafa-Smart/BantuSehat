'use client';

import type { EmergencyIceProfile } from '@/domain/entities/emergency-ice';
import { UiGlyph } from '../components/ui-glyph';

interface SosActionsProps {
  profile: EmergencyIceProfile;
  onStartSos: () => void;
}

export function SosActions({ profile, onStartSos }: SosActionsProps) {
  return (
      <div className="space-y-3">
        <button
          type="button"
          onClick={() => onStartSos()}
          className="w-full flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between p-5 rounded-3xl bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 text-white shadow-lg border border-amber-400/60 hover:scale-[1.01] active:scale-[0.98] transition-all text-left"
        >
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-100">
              Otomatis di Background (100% Gratis)
            </div>
            <div className="text-xl sm:text-2xl font-black tracking-tight text-white">
              KIRIM SOS KE TELEGRAM
            </div>
            <div className="text-xs text-amber-50 mt-0.5">
              Mengirim pesan darurat &amp; pin lokasi GPS ke semua kontak aktif dengan countdown yang dapat dibatalkan.
            </div>
          </div>
          <span className="rounded-xl bg-white px-3.5 py-2 text-xs font-extrabold text-rose-700 shadow-sm shrink-0">
            MULAI SOS
          </span>
        </button>

        <a
          href="tel:119"
          aria-label="Panggil Ambulans 119 sekarang"
          className="group relative flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between p-5 sm:p-6 rounded-3xl bg-gradient-to-r from-rose-600 via-rose-500 to-rose-600 text-white shadow-[0_12px_32px_rgba(160,27,53,0.12)] border-2 border-rose-400 hover:scale-[1.01] active:scale-[0.98] transition-all"
        >
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-2xl shrink-0">
              <UiGlyph name="phone" size={24} />
            </div>
            <div className="text-left">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-100">
                Panggilan Darurat Bebas Pulsa
              </div>
              <div className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                PANGGIL 119
              </div>
              <div className="text-xs text-rose-100 mt-0.5">
                Layanan Gawat Darurat Medis &amp; Ambulans Indonesia
              </div>
            </div>
          </div>
          <div className="text-xl font-bold bg-white text-rose-600 px-3 py-1.5 rounded-xl shadow-md shrink-0">
            HUBUNGI
          </div>
        </a>

        {profile.emergencyContactPhone && (
          <a
            href={`tel:${profile.emergencyContactPhone}`}
            aria-label={`Hubungi kontak darurat ${profile.emergencyContactName}`}
            className="flex items-center justify-between p-4 rounded-2xl bg-surface-pure border border-sky-200 text-text-body hover:bg-sky-100 active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-sky-500/20 text-sky-700 border border-sky-500/30 flex items-center justify-center text-lg shrink-0">
                <UiGlyph name="phone" size={20} />
              </div>
              <div className="text-left">
                <div className="text-xs font-bold text-sky-700 uppercase tracking-wider">
                  Kontak Darurat Keluarga (ICE)
                </div>
                <div className="text-sm font-bold text-text-main">
                  {profile.emergencyContactName} ({profile.emergencyContactRelation})
                </div>
                <div className="text-xs text-text-body font-mono">
                  {profile.emergencyContactPhone}
                </div>
              </div>
            </div>
            <span className="text-xs font-bold text-sky-700 bg-sky-100 text-navy-800 px-2.5 py-1 rounded-lg border border-sky-200">
              Panggil ICE
            </span>
          </a>
        )}
      </div>
  );
}

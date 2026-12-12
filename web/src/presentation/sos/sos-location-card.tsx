'use client';

import { UiGlyph } from '../components/ui-glyph';
import type { EmergencyShareCoords } from '@/domain/entities/emergency-share';

interface SosLocationCardProps {
  coords: EmergencyShareCoords | null;
  isLocating: boolean;
  locationError: string | null;
  copiedCoords: boolean;
  whatsappUrl: string;
  smsUrl: string;
  onCopyCoords: () => void;
}

export function SosLocationCard({
  coords,
  isLocating,
  locationError,
  copiedCoords,
  whatsappUrl,
  smsUrl,
  onCopyCoords,
}: SosLocationCardProps) {
  return (
      <div className="p-4 sm:p-5 rounded-3xl bg-surface-pure border border-sky-200 space-y-3 text-left">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UiGlyph name="pin" size={17} />
            <h2 className="text-sm font-bold text-text-main">
              Koordinat Lokasi Penjemputan GPS
            </h2>
          </div>
          {isLocating && (
            <span className="text-xs text-amber-700 animate-pulse font-medium">
              Mencari satelit…
            </span>
          )}
        </div>

        {coords ? (
          <div className="space-y-3">
            <div className="flex items-baseline justify-between p-3 rounded-2xl bg-surface-pure border border-sky-200 font-mono text-xs">
              <div>
                <div className="text-xs text-text-muted uppercase">Lintang &amp; Bujur</div>
                <div className="text-emerald-700 font-bold text-sm sm:text-base mt-0.5 select-all">
                  {coords.latitude.toFixed(6)}, {coords.longitude.toFixed(6)}
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-text-muted uppercase">Akurasi GPS</div>
                <div className="text-text-body font-semibold mt-0.5">
                  ±{coords.accuracy} meter
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onCopyCoords}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-navy-800 hover:bg-navy-700 text-xs font-semibold text-white transition active:scale-95"
              >
                <span>{copiedCoords ? '✓' : '⧉'}</span>
                <span>{copiedCoords ? 'Koordinat Tersalin' : 'Salin Koordinat'}</span>
              </button>

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer noopener"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-xs font-bold text-white transition active:scale-95"
              >
                <UiGlyph name="phone" size={15} />
                <span>Bagikan ke WhatsApp</span>
              </a>

              <a
                href={smsUrl}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-xs font-bold text-white transition active:scale-95"
              >
                <span>✉️</span>
                <span>Kirim SMS Darurat</span>
              </a>
            </div>
          </div>
        ) : (
          <div className="text-xs text-text-muted py-1">
            {locationError || 'Mendeteksi posisi perangkat untuk tim medis ambulans…'}
          </div>
        )}
      </div>
  );
}

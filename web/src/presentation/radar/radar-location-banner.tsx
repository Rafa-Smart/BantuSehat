import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { UiGlyph } from '../components/ui-glyph';
import { useState } from 'react';

/** GPS asli biasanya di bawah ~50 m; di atas ini hampir pasti Wi-Fi/IP yang bisa meleset jauh. */
const UNCERTAIN_ACCURACY_METERS = 150;

function isLocationUncertain(accuracyMeters?: number | null): accuracyMeters is number {
  return accuracyMeters != null && accuracyMeters >= UNCERTAIN_ACCURACY_METERS;
}

function describeAccuracy(meters: number): string {
  return meters >= 1000 ? `${Math.round(meters / 1000)} km` : `${Math.round(meters)} m`;
}

export interface RadarLocationBannerProps {
  isGpsActive: boolean;
  latitude?: number;
  longitude?: number;
  accuracyMeters?: number | null;
  locationName?: string | null;
  isLocating?: boolean;
  isSearchingGeocode?: boolean;
  geocodeError?: string | null;
  onDetectCurrentLocation: () => void;
  onSearchManualLocation: (query: string) => void;
  className?: string;
}

export function RadarLocationBanner({
  isGpsActive,
  latitude,
  longitude,
  accuracyMeters,
  locationName,
  isLocating = false,
  isSearchingGeocode = false,
  geocodeError,
  onDetectCurrentLocation,
  onSearchManualLocation,
  className = '',
}: RadarLocationBannerProps) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [manualQuery, setManualQuery] = useState('');

  const handleSubmitSearch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = manualQuery.trim();
    if (trimmed.length >= 2) {
      onSearchManualLocation(trimmed);
      setIsSearchOpen(false);
      setManualQuery('');
    }
  };

  const isApproximate = isLocationUncertain(accuracyMeters);
  const formattedCoords = latitude !== undefined && longitude !== undefined
    ? `${latitude.toFixed(4)}, ${longitude.toFixed(4)}` : null;

  return (
    <div
      className={`rounded-2xl border border-slate-200/80 bg-white/70 backdrop-blur-md p-4 shadow-xs transition-all ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Location Info */}
        <div className="flex items-start gap-3">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              isGpsActive && !isApproximate
                ? 'bg-emerald-50 text-emerald-600 border border-emerald-200'
                : 'bg-sky-50 text-sky-600 border border-sky-200'
            }`}
          >
            {isGpsActive ? (
              <UiGlyph name="directions" size={19} />
            ) : (
              <UiGlyph name="pin" size={19} />
            )}
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                  isApproximate
                    ? 'bg-amber-100/80 text-amber-800'
                    : isGpsActive
                    ? 'bg-emerald-100/70 text-emerald-800'
                    : 'bg-sky-100/70 text-sky-800'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isApproximate ? 'bg-amber-500' : isGpsActive ? 'bg-emerald-500 animate-pulse' : 'bg-sky-500'
                  }`}
                />
                {isLocating ? 'Mendeteksi lokasi' : isApproximate ? 'Lokasi Perkiraan' : isGpsActive ? 'GPS Aktif' : formattedCoords ? 'Lokasi Manual' : 'Lokasi belum tersedia'}
              </span>
              {formattedCoords && <span className="text-xs font-mono text-text-muted">{formattedCoords}</span>}
            </div>

            <p className="text-sm font-semibold text-navy-900 mt-0.5">
              {locationName || (isApproximate ? 'Perkiraan dari Wi-Fi/jaringan' : isGpsActive ? 'Posisi GPS Perangkat Saat Ini' : formattedCoords ? 'Lokasi yang dipilih' : 'Gunakan GPS atau cari kota/alamat.')}
            </p>
            {isApproximate && (
              <p role="alert" className="mt-1 text-xs font-semibold text-amber-800">
                {`Perangkat ini tidak punya GPS sungguhan, jadi posisi hanya perkiraan Wi-Fi/jaringan (akurasi sekitar ${describeAccuracy(accuracyMeters)}) dan bisa meleset ke kota lain. Klik \"Cari Kota / Alamat\" lalu isi kecamatan Anda; pilihan itu akan diingat.`}
              </p>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <button
            type="button"
            onClick={() => setIsSearchOpen((prev) => !prev)}
            className="px-3 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-all cursor-pointer"
          >
            {isSearchOpen ? 'Tutup Cari' : 'Cari Kota / Alamat'}
          </button>

          <button
            type="button"
            disabled={isLocating}
            onClick={onDetectCurrentLocation}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-xl bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <UiGlyph name={isLocating ? 'time' : 'pin'} size={15} />
            <span>{isLocating ? 'Mendeteksi...' : 'Lokasi Saya'}</span>
          </button>
        </div>
      </div>

      {geocodeError && !isSearchOpen && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          {geocodeError}
        </p>
      )}

      {/* Manual Search Expandable Box */}
      {isSearchOpen && (
        <form onSubmit={handleSubmitSearch} className="mt-3 pt-3 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <input
              type="text"
              aria-label="Cari kota atau alamat"
              maxLength={120}
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Ketik nama kota, kecamatan, atau alamat (mis: Bandung, Tebet)..."
              className="flex-1 px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white text-navy-900 focus:outline-hidden focus:ring-2 focus:ring-teal-500"
              autoFocus
            />
            <button
              type="submit"
              disabled={isSearchingGeocode || manualQuery.trim().length < 2}
              className="px-4 py-2 text-xs font-bold rounded-xl bg-navy-900 text-white hover:bg-navy-800 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSearchingGeocode ? <><BusySkeleton /> Mencari...</> : 'Cari'}
            </button>
          </div>
          {geocodeError && (
            <p role="alert" className="text-[11px] text-red-600 mt-1.5 font-medium">{geocodeError}</p>
          )}
        </form>
      )}
    </div>
  );
}

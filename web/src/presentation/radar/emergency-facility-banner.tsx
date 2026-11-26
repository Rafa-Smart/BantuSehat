import { UiGlyph } from '../components/ui-glyph';
import {
  type RadarFacility,
  formatDistance,
  buildGoogleMapsUrl,
} from '@/domain/entities/radar';

export interface EmergencyFacilityBannerProps {
  facility: RadarFacility;
  className?: string;
}

export function EmergencyFacilityBanner({
  facility,
  className = '',
}: EmergencyFacilityBannerProps) {
  const phoneHref =
    facility.emergencyPhoneUrl || (facility.phoneNumber ? `tel:${facility.phoneNumber}` : null);
  const mapsHref =
    facility.googleMapsUrl ||
    buildGoogleMapsUrl(facility.latitude, facility.longitude, facility.name);

  return (
    <div
      role="alert"
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-r from-red-600 via-rose-600 to-red-700 text-white p-4 sm:p-5 shadow-lg shadow-red-950/15 mb-6 border border-red-500/40 ${className}`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left Side: Badge and Info */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-white/20 backdrop-blur-xs text-xs select-none">
              <UiGlyph name="emergency" size={14} />
            </span>
            <span className="text-[11px] font-black uppercase tracking-wider text-red-100">
              IGD 24 Jam Siaga Terdekat
            </span>
            <span className="px-2 py-0.5 rounded-full bg-white/20 text-[11px] font-bold text-white">
              {formatDistance(facility.distanceKm)}
            </span>
          </div>

          <h3 className="text-lg sm:text-xl font-bold tracking-tight text-white mt-1">
            {facility.name}
          </h3>

          <p className="text-xs sm:text-sm text-red-100/90 line-clamp-2 max-w-xl">
            {facility.address}
          </p>
        </div>

        {/* Right Side: Quick Action CTAs */}
        <div className="flex items-center gap-2 shrink-0">
          {phoneHref && (
            <a
              href={phoneHref}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-red-700 font-bold text-xs shadow-xs hover:bg-red-50 transition-all cursor-pointer"
            >
              <UiGlyph name="phone" size={15} />
              <span>Hubungi IGD</span>
            </a>
          )}

          <a
            href={mapsHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-900/40 hover:bg-red-900/60 text-white font-bold text-xs border border-white/20 transition-all cursor-pointer"
          >
            <UiGlyph name="directions" size={15} />
            <span>Rute Cepat</span>
          </a>
        </div>
      </div>
    </div>
  );
}

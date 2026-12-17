import { UiGlyph } from '../components/ui-glyph';
import { FacilitySourceBadge } from './facility-source-badge';
import {
  type RadarFacility,
  formatDistance,
  getFacilityTypeLabel,
  buildGoogleMapsUrl,
} from '@/domain/entities/radar';

export interface FacilityCardProps {
  facility: RadarFacility;
  onSelect?: (facility: RadarFacility) => void;
  className?: string;
}

export function FacilityCard({
  facility,
  onSelect,
  className = '',
}: FacilityCardProps) {
  const mapsHref =
    facility.googleMapsUrl ||
    buildGoogleMapsUrl(facility.latitude, facility.longitude, facility.name);

  const phoneHref =
    facility.phoneNumber ? `tel:${facility.phoneNumber.replace(/[^\d+]/g, '')}` : null;

  const categoryLabel = getFacilityTypeLabel(facility.type);

  return (
    <article
      tabIndex={0}
      role="region"
      aria-label={facility.name}
      onClick={() => onSelect?.(facility)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect?.(facility);
        }
      }}
      className={`rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs hover:shadow-md hover:border-teal-500/30 transition-all duration-200 cursor-pointer ${className}`}
    >
      {/* Header Badges */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200">
            {categoryLabel}
          </span>

          {facility.hasEmergency && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-red-100 text-red-800 border border-red-200 flex items-center gap-1">
              <UiGlyph name="emergency" size={13} />
              <span>IGD 24 Jam</span>
            </span>
          )}

          <FacilitySourceBadge source={facility.source} />

          {facility.isOpen24h && (
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-indigo-50 text-indigo-800 border border-indigo-200 flex items-center gap-1">
              <UiGlyph name="moon" size={13} />
              <span>Buka 24 Jam</span>
            </span>
          )}
        </div>

        {/* Distance Badge */}
        <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-slate-100 text-navy-900 border border-slate-200">
          {formatDistance(facility.distanceKm)}
        </span>
      </div>

      {/* Facility Name */}
      <h3 className="text-base sm:text-lg font-bold text-navy-900 tracking-tight leading-snug">
        {facility.name}
      </h3>

      {/* Address */}
      <div className="flex items-start gap-1.5 text-xs text-text-muted mt-1.5">
        <UiGlyph name="pin" size={14} className="mt-0.5 shrink-0 text-slate-400" />
        <p className="line-clamp-2">
          {facility.address}
          {facility.city ? `, ${facility.city}` : ''}
        </p>
      </div>

      {/* Meta: Travel duration & Phone */}
      <div className="flex flex-wrap items-center gap-3 text-xs text-text-muted mt-2.5 pt-2 border-t border-slate-100">
        {typeof facility.estimatedDurationMins === 'number' && (
          <div className="flex items-center gap-1">
            <UiGlyph name="car" size={14} />
            <span className="font-medium">{`± ${facility.estimatedDurationMins} menit`}</span>
          </div>
        )}

        {facility.phoneNumber && (
          <div className="flex items-center gap-1">
            <UiGlyph name="phone" size={14} />
            <span className="font-mono text-slate-700">{facility.phoneNumber}</span>
          </div>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex items-center gap-2 mt-4 pt-2">
        <a
          href={mapsHref}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 transition-all cursor-pointer"
        >
          <UiGlyph name="directions" size={15} />
          <span>Petunjuk Arah</span>
        </a>

        {phoneHref && (
          <a
            href={phoneHref}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-all cursor-pointer"
          >
            <UiGlyph name="phone" size={15} />
            <span>Hubungi</span>
          </a>
        )}
      </div>
    </article>
  );
}

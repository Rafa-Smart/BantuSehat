import type { FacilityType } from '@/domain/entities/radar';
import { UiGlyph, type GlyphName } from '../components/ui-glyph';
import { RADAR_RADIUS_OPTIONS } from '@/domain/radar/radius-ladder';

export interface RadarCategoryChipsProps {
  selectedCategory: FacilityType;
  onSelectCategory: (category: FacilityType) => void;
  selectedRadiusKm: number;
  onSelectRadiusKm: (radiusKm: number) => void;
  onlyOpen24h: boolean;
  onToggleOpen24h: (val: boolean) => void;
  onlyEmergency: boolean;
  onToggleEmergency: (val: boolean) => void;
  disabled?: boolean;
  className?: string;
}

const CATEGORIES: { id: FacilityType; label: string; icon: GlyphName }[] = [
  { id: 'all', label: 'Semua', icon: 'search' },
  { id: 'hospital', label: 'Rumah Sakit', icon: 'health' },
  { id: 'puskesmas', label: 'Puskesmas', icon: 'health' },
  { id: 'clinic', label: 'Klinik', icon: 'health' },
  { id: 'pharmacy', label: 'Apotek', icon: 'medicine' },
];


export function RadarCategoryChips({
  selectedCategory,
  onSelectCategory,
  selectedRadiusKm,
  onSelectRadiusKm,
  onlyOpen24h,
  onToggleOpen24h,
  onlyEmergency,
  onToggleEmergency,
  disabled = false,
  className = '',
}: RadarCategoryChipsProps) {
  return (
    <div className={`radar-filters space-y-3 ${className}`}>
      {/* Category Choice Chips */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
          Kategori Fasilitas
        </label>
        <div className="radar-filters__categories flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                disabled={disabled}
                onClick={() => onSelectCategory(cat.id)}
                aria-pressed={isSelected}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                  isSelected
                    ? 'bg-teal-700 text-white shadow-xs'
                    : 'bg-white/80 hover:bg-slate-100 text-navy-900 border border-slate-200'
                }`}
              >
                <UiGlyph name={cat.icon} size={14} />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Radius & Toggles Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
        {/* Radius selector */}
        <div className="radar-filters__radius flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
            Radius:
          </span>
          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            {RADAR_RADIUS_OPTIONS.map((r) => {
              const isSelected = selectedRadiusKm === r;
              return (
                <button
                  key={r}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSelectRadiusKm(r)}
                  className={`px-2 py-0.5 text-[11px] font-bold rounded-md transition-all cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'bg-white text-navy-900 shadow-xs'
                      : 'text-text-muted hover:text-navy-900'
                  }`}
                >
                  {`${r} km`}
                </button>
              );
            })}
          </div>
        </div>

        {/* Feature Toggles (24 Jam & IGD) */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleOpen24h(!onlyOpen24h)}
            aria-pressed={onlyOpen24h}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
              onlyOpen24h
                ? 'bg-teal-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
            }`}
          >
            <UiGlyph name="moon" size={14} />
            <span>Buka 24 Jam</span>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onToggleEmergency(!onlyEmergency)}
            aria-pressed={onlyEmergency}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50 ${
              onlyEmergency
                ? 'bg-red-600 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
            }`}
          >
            <UiGlyph name="emergency" size={14} />
            <span>Hanya IGD</span>
          </button>
        </div>
      </div>
    </div>
  );
}

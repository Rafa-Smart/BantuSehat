import { UiGlyph } from '../components/ui-glyph';
export type DrugClassFilter = 'Bebas' | 'Bebas Terbatas' | 'Keras' | null;

export interface MedicineSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  selectedClass: DrugClassFilter;
  onSelectClass: (drugClass: DrugClassFilter) => void;
  isSearching?: boolean;
  className?: string;
}

const DRUG_CLASS_FILTERS: { id: DrugClassFilter; label: string; color: string }[] = [
  { id: null, label: 'Semua Golongan', color: 'slate' },
  { id: 'Bebas', label: 'Obat Bebas (Hijau)', color: 'emerald' },
  { id: 'Bebas Terbatas', label: 'Bebas Terbatas (Biru)', color: 'sky' },
  { id: 'Keras', label: 'Obat Keras (Merah - K)', color: 'red' },
];

export function MedicineSearchBar({
  query,
  onQueryChange,
  selectedClass,
  onSelectClass,
  isSearching = false,
  className = '',
}: MedicineSearchBarProps) {
  return (
    <div className={`space-y-3 mb-6 ${className}`}>
      {/* Search Input Bar */}
      <div className="relative flex items-center">
        <span className="absolute left-3.5 text-slate-400 select-none text-sm">
          <UiGlyph name={isSearching ? 'time' : 'search'} size={17} />
        </span>
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Cari obat resmi BPOM (nama generik, merk, atau indikasi)..."
          className="w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm rounded-2xl border border-slate-200/90 bg-white/90 shadow-xs focus:outline-hidden focus:ring-2 focus:ring-teal-500 text-navy-900 placeholder:text-text-muted"
        />
        {query.length > 0 && (
          <button
            type="button"
            onClick={() => onQueryChange('')}
            aria-label="Hapus kata kunci pencarian"
            className="absolute right-3.5 text-slate-400 hover:text-slate-600 text-xs font-bold w-5 h-5 flex items-center justify-center rounded-full bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
          >
            ✕
          </button>
        )}
      </div>

      {/* Drug Classification Filter Pills */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-wider text-text-muted mb-1.5">
          Golongan Obat Resmi BPOM
        </label>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {DRUG_CLASS_FILTERS.map((item) => {
            const isSelected = selectedClass === item.id;
            return (
              <button
                key={item.id ?? 'all'}
                type="button"
                onClick={() => onSelectClass(item.id)}
                aria-pressed={isSelected}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                  isSelected
                    ? item.color === 'emerald'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : item.color === 'sky'
                        ? 'bg-sky-600 text-white shadow-xs'
                        : item.color === 'red'
                          ? 'bg-red-600 text-white shadow-xs'
                          : 'bg-navy-900 text-white shadow-xs'
                    : 'bg-white/80 hover:bg-slate-100 text-slate-700 border border-slate-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

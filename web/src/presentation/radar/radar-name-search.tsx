'use client';

export interface RadarNameSearchProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

/** Kolom cari nama faskes (mis. "Hasan Sadikin"); hasil dimuat otomatis setelah jeda mengetik. */
export function RadarNameSearch({ value, onChange, disabled = false }: RadarNameSearchProps) {
  return (
    <label className="block">
      <span className="sr-only">Cari nama rumah sakit, klinik, atau apotek</span>
      <input
        type="search"
        value={value}
        maxLength={60}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Cari nama rumah sakit, klinik, atau apotek"
        className="min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-navy-900 placeholder:text-slate-400 focus-visible:outline-2 focus-visible:outline-teal-600 disabled:opacity-60"
      />
    </label>
  );
}

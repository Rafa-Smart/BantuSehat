/** Kolom angka: boleh koma/titik, tanpa batas langkah, awalnya kosong (hanya contoh di placeholder). */
export function NumberField({
  label,
  unit,
  value,
  onChange,
  placeholder,
  optional = false,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (next: string) => void;
  placeholder: string;
  optional?: boolean;
}) {
  return (
    <label className="space-y-1 text-sm">
      <span className="font-semibold text-navy-800">
        {label} ({unit}){optional ? ', boleh dikosongkan' : ''}
      </span>
      <input
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        placeholder={`Contoh: ${placeholder}`}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-xl border border-slate-300 px-3 py-2 placeholder:text-slate-400"
      />
    </label>
  );
}

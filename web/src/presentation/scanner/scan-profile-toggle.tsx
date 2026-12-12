'use client';

interface ScanProfileToggleProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}

/** Tombol opt-in untuk menyertakan data profil medis (usia, alergi, kondisi kronis, obat rutin). */
export function ScanProfileToggle({ checked, disabled = false, onChange }: ScanProfileToggleProps) {
  return (
    <label className="flex items-start gap-3 p-3 rounded-xl border border-sky-200 bg-white/80 cursor-pointer disabled:opacity-60">
      <input
        type="checkbox"
        role="switch"
        aria-checked={checked}
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 accent-navy-800"
      />
      <span className="text-xs text-text-body">
        <span className="block font-semibold text-navy-800">Sertakan data profil medis saya</span>
        Usia, jenis kelamin, alergi, kondisi kronis, dan obat rutin dipertimbangkan untuk analisis. Nama, NIK, dan kontak tidak pernah dikirim.
      </span>
    </label>
  );
}

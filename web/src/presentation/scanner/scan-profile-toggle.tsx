'use client';

interface ScanProfileToggleProps {
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
  /** Satu baris ringkas; penjelasan lengkap tersedia sebagai tooltip dan untuk pembaca layar. */
  compact?: boolean;
}

const DESCRIPTION = 'Usia, jenis kelamin, alergi, kondisi kronis, dan obat rutin dipertimbangkan untuk analisis. Nama, NIK, dan kontak tidak pernah dikirim.';

/** Tombol opt-in untuk menyertakan data profil medis (usia, alergi, kondisi kronis, obat rutin). */
export function ScanProfileToggle({ checked, disabled = false, onChange, compact = false }: ScanProfileToggleProps) {
  if (compact) {
    return (
      <label title={DESCRIPTION} className="inline-flex items-center gap-2 rounded-full border border-sky-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-navy-800 cursor-pointer">
        <input type="checkbox" role="switch" aria-checked={checked} aria-describedby="scan-profile-desc" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-navy-800" />
        <span>Sertakan profil medis</span>
        <span id="scan-profile-desc" className="sr-only">{DESCRIPTION}</span>
      </label>
    );
  }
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
        {DESCRIPTION}
      </span>
    </label>
  );
}

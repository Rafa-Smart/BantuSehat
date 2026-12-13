'use client';

interface ScanProfileFlagsNoteProps {
  flags: readonly string[];
}

/** Menampilkan faktor profil yang benar-benar dipertimbangkan dalam hasil scan. */
export function ScanProfileFlagsNote({ flags }: ScanProfileFlagsNoteProps) {
  if (flags.length === 0) return null;
  return (
    <section className="rounded-xl border border-sky-200 bg-sky-50 p-3 text-xs text-text-body" aria-label="Faktor profil">
      <p className="font-semibold text-navy-800 mb-1">Faktor profil yang dipertimbangkan</p>
      <ul className="list-disc pl-4 space-y-0.5">
        {flags.map((flag, idx) => <li key={idx}>{flag}</li>)}
      </ul>
    </section>
  );
}

export interface ScannerHeaderProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  glyph?: string;
}

export function ScannerHeader({
  eyebrow = 'PEMERIKSAAN DIGITAL',
  title = 'Pindai kesehatan',
  description = 'Pilih jenis pemeriksaan untuk mulai.',
  glyph = '⌗',
}: ScannerHeaderProps) {
  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-1">
        <span className="font-mono text-xs font-bold text-sky-600 select-none">{glyph}</span>
        <span className="text-[11px] font-bold tracking-wider text-text-muted uppercase">
          {eyebrow}
        </span>
      </div>
      <h1 className="font-heading text-2xl sm:text-3xl font-bold text-navy-900 tracking-tight">
        {title}
      </h1>
      <p className="text-xs sm:text-sm text-text-muted mt-1">{description}</p>
    </div>
  );
}

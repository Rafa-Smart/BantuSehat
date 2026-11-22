export interface SoapHeaderProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  glyph?: string;
  isLoading?: boolean;
  onRefresh?: () => void;
}

export function SoapHeader({
  eyebrow = 'REKAM MEDIS ELEKTRONIK (RME)',
  title = 'Catatan Medis S-O-A-P',
  description = 'Ringkasan pemeriksaan klinis terstandarisasi format SOAP & RME elektronik.',
  glyph = '⌗',
  isLoading = false,
  onRefresh,
}: SoapHeaderProps) {
  return (
    <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 mb-1">
          <span className="font-mono text-xs font-bold text-sky600 select-none">{glyph}</span>
          <span className="text-[11px] font-bold tracking-wider text-textMuted uppercase">
            {eyebrow}
          </span>
        </div>
        <h1 className="font-heading text-2xl sm:text-3xl font-bold text-navy900 tracking-tight">
          {title}
        </h1>
        <p className="text-xs sm:text-sm text-textMuted mt-1">{description}</p>
      </div>
      {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label={isLoading ? 'Sedang memuat catatan' : 'Muat ulang catatan'}
          className="self-start sm:self-auto inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold text-navy800 bg-surfacePure border border-sky200 rounded-xl hover:bg-sky50 active:scale-95 transition disabled:opacity-60 disabled:cursor-not-allowed shadow-xs"
        >
          <span
            className={`font-mono text-sm leading-none transition-transform ${
              isLoading ? 'animate-spin' : ''
            }`}
            aria-hidden="true"
          >
            ↻
          </span>
          <span>{isLoading ? 'Memuat…' : 'Perbarui'}</span>
        </button>
      )}
    </div>
  );
}

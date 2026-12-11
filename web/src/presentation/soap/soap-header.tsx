import Image from 'next/image';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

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
    <header className="soap-hero">
      <div className="soap-hero__copy">
        <div className="soap-hero__eyebrow"><span aria-hidden="true">{glyph}</span>{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
        {onRefresh && (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label={isLoading ? 'Sedang memuat catatan' : 'Muat ulang catatan'}
          className="soap-hero__refresh"
        >
          {isLoading ? <LoadingSkeleton variant="inline" label="Memuat catatan" /> : <span aria-hidden="true">↻</span>}
          <span>{isLoading ? 'Memuat…' : 'Perbarui'}</span>
        </button>
        )}
      </div>
      <Image src="/dashboard-clone/67925a58.webp" width={180} height={200} alt="" className="soap-hero__mascot" priority />
    </header>
  );
}

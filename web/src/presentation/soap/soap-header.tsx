import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';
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
    <WorkspacePageHeader
      title={title}
      eyebrow={<><span aria-hidden="true">{glyph}</span>{eyebrow}</>}
      description={description}
      actions={onRefresh ? (
        <button
          type="button"
          onClick={onRefresh}
          disabled={isLoading}
          aria-label={isLoading ? 'Sedang memuat catatan' : 'Muat ulang catatan'}
          className={workspaceHeaderAction}
        >
          {isLoading ? <LoadingSkeleton variant="inline" label="Memuat catatan" /> : <span aria-hidden="true">↻</span>}
          <span>{isLoading ? 'Memuat…' : 'Perbarui'}</span>
        </button>
      ) : null}
    />
  );
}

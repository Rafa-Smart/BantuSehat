import { WorkspacePageHeader } from '../workspace/workspace-page-header';

export interface ScannerHeaderProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  glyph?: string;
}

export function ScannerHeader({
  eyebrow = 'PEMERIKSAAN DIGITAL',
  title = 'Pindai kesehatan',
  description = 'Pilih jenis pemeriksaan untuk mulai. Hasil lab, kulit, dan luka tersedia dalam satu tempat.',
  glyph = '⌗',
}: ScannerHeaderProps) {
  return (
    <WorkspacePageHeader
      title={title}
      eyebrow={<><span aria-hidden="true">{glyph}</span>{eyebrow}</>}
      description={description}
    />
  );
}

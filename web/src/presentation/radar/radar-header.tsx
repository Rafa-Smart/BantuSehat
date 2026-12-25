import { WorkspacePageHeader } from '../workspace/workspace-page-header';

export interface RadarHeaderProps {
  eyebrow?: string;
  title?: string;
  description?: string;
  glyph?: string;
}

export function RadarHeader({
  eyebrow = 'RADAR KESEHATAN',
  title = 'Fasilitas & Apotek Terdekat',
  description = 'Temukan fasilitas kesehatan yang siaga 24 jam dan IGD terdekat, serta cari obat yang terdaftar resmi di BPOM.',
  glyph = '⌗',
}: RadarHeaderProps) {
  return (
    <WorkspacePageHeader
      title={title}
      eyebrow={<><span aria-hidden="true">{glyph}</span>{eyebrow}</>}
      description={description}
    />
  );
}

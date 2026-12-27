import { WorkspacePageHeader } from '../workspace/workspace-page-header';
import { SosBackLink } from './sos-back-link';

export function SosNavHero() {
  return (
    <WorkspacePageHeader
      title="Layanan Darurat 119 &amp; ICE"
      eyebrow={<><span aria-hidden="true" className="size-2 rounded-full bg-rose-300" /> Darurat SOS</>}
      description="Hubungi ambulans Kemenkes 119, bagikan lokasi, dan akses profil medis darurat."
      actions={<SosBackLink />}
    />
  );
}

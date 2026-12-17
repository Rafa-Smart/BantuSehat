import Link from 'next/link';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';

export function SosNavHero() {
  return (
    <WorkspacePageHeader
      title="Layanan Darurat 119 &amp; ICE"
      eyebrow={<><span aria-hidden="true" className="size-2 rounded-full bg-rose-300" /> Darurat SOS</>}
      description="Hubungi ambulans Kemenkes 119, bagikan lokasi, dan akses profil medis darurat."
      actions={<Link href="/app" className={workspaceHeaderAction}>← Kembali ke Beranda</Link>}
    />
  );
}

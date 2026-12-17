import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { WorkspacePublicFrame } from '@/presentation/workspace/workspace-public-frame';
import { ConsentScreen } from '@/presentation/consent/consent-screen';

export const metadata: Metadata = {
  title: 'Pemberitahuan & Persetujuan Privasi | BantuSehat MediCore AI',
  description:
    'Persetujuan eksplisit pemrosesan data medis pasien dan integrasi CDSS AI sesuai UU PDP No. 27/2022.',
};

export default function ConsentPage() {
  return (
    <div className="min-h-dvh bg-canvas-bg">
      <WorkspacePublicFrame>
        <Suspense
          fallback={
            <LoadingSkeleton variant="page" count={1} label="Memuat lembar persetujuan privasi" />
          }
        >
          <ConsentScreen />
        </Suspense>
      </WorkspacePublicFrame>
    </div>
  );
}

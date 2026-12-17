'use client';

import dynamic from 'next/dynamic';
import { useState } from 'react';
import type { DashboardSummary } from '@/domain/entities/home-dashboard';
import { LoadingSkeleton } from '../components/loading-skeleton';

const HomeDashboard = dynamic(() => import('./home-dashboard').then((module) => module.HomeDashboard), {
  loading: () => <LoadingSkeleton variant="cards" label="Memuat fitur lainnya" />,
});

export function DashboardExtraFeatures({ initialSummary }: { initialSummary: DashboardSummary }) {
  const [hasOpened, setHasOpened] = useState(false);

  return (
    <details
      className="hc-more"
      onToggle={(event) => {
        if (event.currentTarget.open) setHasOpened(true);
      }}
    >
      <summary>Fitur BantuSehat lainnya</summary>
      {hasOpened && <HomeDashboard initialSummary={initialSummary} />}
    </details>
  );
}

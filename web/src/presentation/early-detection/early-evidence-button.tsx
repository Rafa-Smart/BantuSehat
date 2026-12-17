'use client';

import dynamic from 'next/dynamic';
import { EvidenceSheetButton } from '../components/evidence-sheet-button';
import { LoadingSkeleton } from '../components/loading-skeleton';
import type evidence from './early-evidence.json';

export type EarlyEvidenceTopic = keyof typeof evidence;

const EvidenceContent = dynamic(
  () => import('./early-evidence-content').then((module) => module.EarlyEvidenceContent),
  { loading: () => <LoadingSkeleton variant="list" count={3} label="Memuat rujukan pemeriksaan" /> },
);

export function EarlyEvidenceButton({ topic, title, appearance }: {
  topic: EarlyEvidenceTopic | 'overview';
  title: string;
  appearance?: 'light' | 'dark';
}) {
  return (
    <EvidenceSheetButton
      title={title}
      context="Metode dan sumber"
      label={`Metode dan sumber ${title}`}
      appearance={appearance}
    >
      <EvidenceContent topic={topic} />
    </EvidenceSheetButton>
  );
}

'use client';

import dynamic from 'next/dynamic';
import { EvidenceSheetButton } from '../../components/evidence-sheet-button';
import { LoadingSkeleton } from '../../components/loading-skeleton';
import type { InterviewEvidenceContext } from './interview-evidence-content';

const EvidenceContent = dynamic(
  () => import('./interview-evidence-content').then((module) => module.InterviewEvidenceContent),
  { loading: () => <LoadingSkeleton variant="list" count={3} label="Memuat dasar wawancara" /> },
);

interface InterviewEvidenceButtonProps extends InterviewEvidenceContext {
  appearance?: 'light' | 'dark';
}

export function InterviewEvidenceButton({ appearance, module, moduleVersion = module?.version, question }: InterviewEvidenceButtonProps) {
  return (
    <EvidenceSheetButton
      title={module?.title ?? 'Dasar Wawancara AI'}
      context="Dasar pertanyaan dan rujukan"
      label={module ? `Dasar wawancara: ${module.title}` : 'Dasar dan sumber Wawancara AI'}
      appearance={appearance}
    >
      <EvidenceContent module={module} question={question} moduleVersion={moduleVersion} />
    </EvidenceSheetButton>
  );
}

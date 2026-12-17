import Link from 'next/link';
import type { ReactNode } from 'react';
import { EarlyEvidenceButton, type EarlyEvidenceTopic } from '../early-detection/early-evidence-button';
import { WorkspacePageHeader, workspaceHeaderAction } from '../workspace/workspace-page-header';

interface ClinicalDetailPageProps {
  title: string;
  evidenceTopic: EarlyEvidenceTopic | 'overview';
  eyebrow?: string;
  description?: string;
  backLabel?: string;
  actions?: ReactNode;
  printReport?: boolean;
  children: ReactNode;
}

export function ClinicalDetailPage({
  title,
  evidenceTopic,
  eyebrow,
  description,
  backLabel = 'Katalog Tes',
  actions,
  printReport = false,
  children,
}: ClinicalDetailPageProps) {
  return (
    <div className="w-full min-w-0 space-y-5">
      <div className={printReport ? 'print:hidden' : undefined}>
        <WorkspacePageHeader
          title={title}
          titleAction={<EarlyEvidenceButton topic={evidenceTopic} title={title} appearance="dark" />}
          eyebrow={eyebrow}
          description={description}
          actions={
            <>
              {actions}
              <Link href="/app/deteksi-dini" className={workspaceHeaderAction}>
                <span aria-hidden="true">←</span> {backLabel}
              </Link>
            </>
          }
        />
      </div>
      <div className="mx-auto w-full min-w-0 max-w-5xl space-y-5 print:max-w-none">
        {children}
      </div>
    </div>
  );
}

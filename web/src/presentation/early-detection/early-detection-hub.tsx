'use client';

import { WorkspacePageHeader, workspaceHeaderAction, workspacePrimaryAction } from '../workspace/workspace-page-header';
import Link from 'next/link';
import { useState } from 'react';
import { DOMAIN_META, type DomainId } from './early-detection-catalog';
import { EarlyDetectionModuleCard } from './early-detection-module-card';
import { EarlyEvidenceButton } from './early-evidence-button';

export function EarlyDetectionHub() {
  const [domain, setDomain] = useState<DomainId>('vision');
  const active = DOMAIN_META[domain];

  return (
    <div className="w-full space-y-6">
      <WorkspacePageHeader
        title="Deteksi Dini"
        titleAction={<EarlyEvidenceButton topic="overview" title="Deteksi Dini" appearance="dark" />}
        description="Tugas mandiri untuk mengeksplorasi penglihatan, pendengaran, kognitif, motorik, dan log metabolik. Hasil bersifat indikatif, bukan diagnosis."
        actions={
          <>
            <Link href="/app/ringkasan-deteksi" className={workspacePrimaryAction}>Ringkasan &amp; Cetak PDF</Link>
            <Link href="/app" className={workspaceHeaderAction}>Kembali ke Beranda</Link>
          </>
        }
      />

      <div className="flex flex-wrap gap-2" role="group" aria-label="Kategori deteksi dini">
        {(Object.keys(DOMAIN_META) as DomainId[]).map((id) => {
          const meta = DOMAIN_META[id];
          const isSelected = domain === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setDomain(id)}
              aria-pressed={isSelected}
              className={`rounded-2xl border px-4 py-2.5 text-sm font-bold transition ${
                isSelected
                  ? meta.accent
                  : 'border-sky-200 bg-white text-navy-800 hover:bg-sky-50'
              }`}
            >
              {meta.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {active.modules.map((module) => (
          <EarlyDetectionModuleCard key={module.href} module={module} pill={active.pill} />
        ))}
      </div>
    </div>
  );
}

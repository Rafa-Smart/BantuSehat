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
        description="Tes mandiri untuk penglihatan, pendengaran, daya ingat, gerak tubuh, serta catatan tensi dan gula darah. Hasilnya perkiraan awal, bukan diagnosis."
        actions={
          <>
            <Link href="/app/ringkasan-deteksi" className={workspacePrimaryAction}>Ringkasan &amp; Cetak PDF</Link>
            <Link href="/app" className={workspaceHeaderAction}>Kembali ke Beranda</Link>
          </>
        }
      />

      {/* Satu baris yang dapat digeser di layar kecil (dulu pecah menjadi 3 baris). */}
      <div
        className="-mx-[var(--workspace-gutter,1rem)] flex gap-2 overflow-x-auto px-[var(--workspace-gutter,1rem)] pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 [&::-webkit-scrollbar]:hidden"
        role="group"
        aria-label="Kategori deteksi dini"
      >
        {(Object.keys(DOMAIN_META) as DomainId[]).map((id) => {
          const meta = DOMAIN_META[id];
          const isSelected = domain === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setDomain(id)}
              aria-pressed={isSelected}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-full border px-4 py-2 text-sm font-bold transition ${
                isSelected
                  ? `${meta.accent} shadow-sm`
                  : 'border-slate-200 bg-white text-navy-800 hover:border-sky-300 hover:bg-sky-50'
              }`}
            >
              {meta.label}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
        {active.modules.map((module) => (
          <EarlyDetectionModuleCard key={module.href} module={module} pill={active.pill} />
        ))}
      </div>
    </div>
  );
}

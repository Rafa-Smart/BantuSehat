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

      <div
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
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
              className={`flex min-h-[4.5rem] flex-col items-start justify-center rounded-2xl border-2 px-4 py-3 text-left transition ${
                isSelected
                  ? `${meta.accent} shadow-md`
                  : 'border-slate-200 bg-white text-navy-900 hover:border-sky-300 hover:bg-sky-50'
              }`}
            >
              <span className="text-[15px] font-bold leading-tight">{meta.label.replace(/\s*\(.*\)$/, '')}</span>
              <span className={`mt-1 text-xs font-medium ${isSelected ? 'text-white/85' : 'text-text-muted'}`}>
                {meta.modules.length} tes dan catatan
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
        {active.modules.map((module) => (
          <EarlyDetectionModuleCard key={module.href} module={module} pill={active.pill} />
        ))}
      </div>
    </div>
  );
}

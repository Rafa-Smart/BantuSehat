'use client';

import Link from 'next/link';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildScreeningReturnHref } from '@/domain/entities/clinical-journey-views';
import type { ScreeningModule } from '@/domain/entities/screening';
import { FrostedGlassCard } from '../../components/frosted-glass-card';
import { UiGlyph } from '../../components/ui-glyph';
import { ScreeningModuleGrid } from './screening-module-grid';

export interface ScreeningCatalogViewProps {
  className?: string;
  modules: ScreeningModule[];
  filteredModules: ScreeningModule[];
  mildCount: number;
  chronicCount: number;
  categoryFilter: 'all' | 'mild' | 'chronic';
  onCategoryFilterChange: (next: 'all' | 'mild' | 'chronic') => void;
  conflictJourney: { existing: ClinicalJourney; pendingModule: ScreeningModule } | null;
  error: string | null;
  onStartModule: (mod: ScreeningModule, options?: { resetDraft?: boolean; ignoreConflict?: boolean }) => void;
}

function ScreeningConflictBanner({ conflictJourney, onStartModule }: { conflictJourney: NonNullable<ScreeningCatalogViewProps['conflictJourney']>; onStartModule: ScreeningCatalogViewProps['onStartModule'] }) {
  if (!conflictJourney.existing.screening) return null;
  return (
    <FrostedGlassCard radius={20} padding="p-4" className="bg-amber-50/90 border-amber-200 space-y-2.5">
      <p className="text-xs font-bold text-amber-950">Anda masih memiliki perjalanan aktif: {conflictJourney.existing.screening.moduleTitle}</p>
      <p className="text-[11px] text-amber-900 leading-relaxed">Apakah Anda ingin melanjutkan hasil sebelumnya atau memulai skrining baru untuk <strong>{conflictJourney.pendingModule.title}</strong>?</p>
      <div className="flex flex-wrap gap-2">
        <Link href={buildScreeningReturnHref(conflictJourney.existing)} className="min-h-11 inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:bg-amber-100/70 transition-colors">Lanjutkan Sebelumnya</Link>
        <button type="button" onClick={() => onStartModule(conflictJourney.pendingModule, { ignoreConflict: true })} className="min-h-11 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors">Mulai Skrining Baru</button>
      </div>
    </FrostedGlassCard>
  );
}

function ScreeningCategoryFilter({ modules, mildCount, chronicCount, categoryFilter, onCategoryFilterChange }: Pick<ScreeningCatalogViewProps, 'modules' | 'mildCount' | 'chronicCount' | 'categoryFilter' | 'onCategoryFilterChange'>) {
  const base = 'min-h-11 px-4 py-2 rounded-full border transition-colors cursor-pointer';
  const idle = 'border-slate-200 bg-white text-text-muted hover:border-sky-300 hover:text-navy-800';
  return (
    <div className="flex flex-wrap items-center gap-2.5 text-sm font-bold">
      <button type="button" onClick={() => onCategoryFilterChange('all')} className={`${base} ${categoryFilter === 'all' ? 'border-navy-800 bg-navy-800 text-white' : idle}`}>Semua ({modules.length})</button>
      <button type="button" onClick={() => onCategoryFilterChange('mild')} className={`${base} flex items-center gap-1 ${categoryFilter === 'mild' ? 'border-emerald-600 bg-emerald-600 text-white' : idle}`}>
        <UiGlyph name="leaf" size={16} /><span>Keluhan Ringan ({mildCount})</span>
      </button>
      <button type="button" onClick={() => onCategoryFilterChange('chronic')} className={`${base} flex items-center gap-1 ${categoryFilter === 'chronic' ? 'border-sky-700 bg-sky-700 text-white' : idle}`}>
        <UiGlyph name="health" size={16} /><span>Penyakit Prioritas ({chronicCount})</span>
      </button>
    </div>
  );
}

const quickToolClass = 'flex flex-col items-center gap-2 rounded-2xl border border-slate-200/90 bg-white p-3.5 font-bold text-navy-800 transition hover:-translate-y-0.5 hover:border-sky-300 hover:shadow-sm motion-reduce:hover:translate-y-0';
const quickToolIcon = 'grid size-10 place-items-center rounded-xl bg-sky-50 text-sky-800';

function ScreeningQuickTools() {
  return (
    <div className="pt-5 border-t border-slate-200/80 space-y-3">
      <h2 className="text-sm font-bold text-navy-800">Alat Cepat Pemeriksaan</h2>
      <div className="grid grid-cols-3 gap-3 text-center text-sm sm:max-w-xl">
        <Link href="/app/scan" className={quickToolClass}><span className={quickToolIcon}><UiGlyph name="document" size={20} /></span><span>Baca Lab</span></Link>
        <Link href="/app/scan" className={quickToolClass}><span className={quickToolIcon}><UiGlyph name="bandage" size={20} /></span><span>Cek Luka</span></Link>
        <Link href="/app/radar" className={quickToolClass}><span className={quickToolIcon}><UiGlyph name="pin" size={20} /></span><span>Radar Faskes</span></Link>
      </div>
    </div>
  );
}

export function ScreeningCatalogView({ className = '', modules, filteredModules, mildCount, chronicCount, categoryFilter, onCategoryFilterChange, conflictJourney, error, onStartModule }: ScreeningCatalogViewProps) {
  return (
    <div className={`w-full space-y-6 text-left ${className}`}>
      {conflictJourney && <ScreeningConflictBanner conflictJourney={conflictJourney} onStartModule={onStartModule} />}
      {error && <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800">{error}</div>}
      <ScreeningCategoryFilter modules={modules} mildCount={mildCount} chronicCount={chronicCount} categoryFilter={categoryFilter} onCategoryFilterChange={onCategoryFilterChange} />
      <ScreeningModuleGrid modules={filteredModules} onStartModule={onStartModule} />
      <ScreeningQuickTools />
    </div>
  );
}

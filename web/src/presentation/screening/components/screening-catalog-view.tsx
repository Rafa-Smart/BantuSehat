'use client';

import Link from 'next/link';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildScreeningReturnHref } from '@/domain/entities/clinical-journey-views';
import type { ScreeningModule } from '@/domain/entities/screening';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningHistoryTab } from './screening-history-tab';
import { FrostedGlassCard } from '../../components/frosted-glass-card';
import { UiGlyph } from '../../components/ui-glyph';
import { ScreeningModuleGrid } from './screening-module-grid';

export interface ScreeningCatalogViewProps {
  className?: string;
  repository: IScreeningRepository;
  modules: ScreeningModule[];
  filteredModules: ScreeningModule[];
  mildCount: number;
  chronicCount: number;
  categoryFilter: 'all' | 'mild' | 'chronic';
  onCategoryFilterChange: (next: 'all' | 'mild' | 'chronic') => void;
  activeTab: 'catalog' | 'history';
  onActiveTabChange: (next: 'catalog' | 'history') => void;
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

function ScreeningTabNav({ activeTab, onActiveTabChange }: { activeTab: 'catalog' | 'history'; onActiveTabChange: (n: 'catalog' | 'history') => void }) {
  const base = 'px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer';
  const active = 'bg-teal-700 text-white shadow-xs';
  const inactive = 'text-text-muted hover:text-navy-800';
  return (
    <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
      <button type="button" onClick={() => onActiveTabChange('catalog')} className={`${base} ${activeTab === 'catalog' ? active : inactive}`}>Katalog Modul</button>
      <button type="button" onClick={() => onActiveTabChange('history')} className={`${base} ${activeTab === 'history' ? active : inactive} flex items-center gap-1.5`}>
        <UiGlyph name="document" size={14} /><span>Riwayat & Tren Risiko</span>
      </button>
    </div>
  );
}

function ScreeningCategoryFilter({ modules, mildCount, chronicCount, categoryFilter, onCategoryFilterChange }: Pick<ScreeningCatalogViewProps, 'modules' | 'mildCount' | 'chronicCount' | 'categoryFilter' | 'onCategoryFilterChange'>) {
  const base = 'px-3 py-1.5 rounded-xl transition-all cursor-pointer';
  return (
    <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl text-xs font-bold w-fit">
      <button type="button" onClick={() => onCategoryFilterChange('all')} className={`${base} ${categoryFilter === 'all' ? 'bg-white text-navy-800 shadow-xs' : 'text-text-muted hover:text-navy-800'}`}>Semua ({modules.length})</button>
      <button type="button" onClick={() => onCategoryFilterChange('mild')} className={`${base} flex items-center gap-1 ${categoryFilter === 'mild' ? 'bg-emerald-600 text-white shadow-xs' : 'text-text-muted hover:text-navy-800'}`}>
        <UiGlyph name="leaf" size={14} /><span>Keluhan Ringan ({mildCount})</span>
      </button>
      <button type="button" onClick={() => onCategoryFilterChange('chronic')} className={`${base} flex items-center gap-1 ${categoryFilter === 'chronic' ? 'bg-teal-700 text-white shadow-xs' : 'text-text-muted hover:text-navy-800'}`}>
        <UiGlyph name="health" size={14} /><span>Penyakit Prioritas ({chronicCount})</span>
      </button>
    </div>
  );
}

function ScreeningQuickTools() {
  return (
    <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
      <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">Alat Cepat Pemeriksaan</h2>
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <Link href="/app/scan" className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"><UiGlyph name="document" size={20} className="mx-auto mb-1" /><span>Baca Lab</span></Link>
        <Link href="/app/scan" className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"><UiGlyph name="bandage" size={20} className="mx-auto mb-1" /><span>Cek Luka</span></Link>
        <Link href="/app/radar" className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"><UiGlyph name="pin" size={20} className="mx-auto mb-1" /><span>Radar Faskes</span></Link>
      </div>
    </div>
  );
}

export function ScreeningCatalogView({ className = '', repository, modules, filteredModules, mildCount, chronicCount, categoryFilter, onCategoryFilterChange, activeTab, onActiveTabChange, conflictJourney, error, onStartModule }: ScreeningCatalogViewProps) {
  return (
    <div className={`w-full space-y-6 text-left ${className}`}>
      {conflictJourney && <ScreeningConflictBanner conflictJourney={conflictJourney} onStartModule={onStartModule} />}
      {error && <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800">{error}</div>}
      <ScreeningTabNav activeTab={activeTab} onActiveTabChange={onActiveTabChange} />
      {activeTab === 'history' ? (
        <ScreeningHistoryTab repository={repository} modules={modules} onStartNewScreening={() => onActiveTabChange('catalog')} />
      ) : (
        <>
          <ScreeningCategoryFilter modules={modules} mildCount={mildCount} chronicCount={chronicCount} categoryFilter={categoryFilter} onCategoryFilterChange={onCategoryFilterChange} />
          <ScreeningModuleGrid modules={filteredModules} onStartModule={onStartModule} />
        </>
      )}
      <ScreeningQuickTools />
    </div>
  );
}

'use client';

import Link from 'next/link';
import type { ClinicalJourney } from '@/domain/entities/clinical-journey';
import { buildScreeningReturnHref } from '@/domain/entities/clinical-journey';
import type { ScreeningModule } from '@/domain/entities/screening';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningHistoryTab } from './screening-history-tab';
import { FrostedGlassCard } from '../../components/frosted-glass-card';
import { UiGlyph, type GlyphName } from '../../components/ui-glyph';
import { ArrowRightIcon } from '../../components/icons';

function getModuleIcon(id: string): GlyphName {
  switch (id) {
    case 'common_cold':
    case 'dyspepsia':
    case 'tension_headache':
    case 'tbc':
    case 'asthma':
    case 'hypertension':
      return 'health';
    case 'diarrhea':
    case 'diabetes':
    case 'uti':
    case 'anemia':
      return 'drop';
    case 'skin_allergy':
      return 'leaf';
    case 'dengue':
    case 'typhoid':
      return 'alert';
    case 'malaria':
      return 'lab';
    default:
      return 'health';
  }
}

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
  conflictJourney: {
    existing: ClinicalJourney;
    pendingModule: ScreeningModule;
  } | null;
  error: string | null;
  onStartModule: (
    mod: ScreeningModule,
    options?: { resetDraft?: boolean; ignoreConflict?: boolean },
  ) => void;
}

export function ScreeningCatalogView({
  className = '',
  repository,
  modules,
  filteredModules,
  mildCount,
  chronicCount,
  categoryFilter,
  onCategoryFilterChange,
  activeTab,
  onActiveTabChange,
  conflictJourney,
  error,
  onStartModule,
}: ScreeningCatalogViewProps) {
  return (
    <div className={`w-full max-w-xl mx-auto space-y-6 pb-20 sm:pb-8 text-left ${className}`}>
      <header className="space-y-1.5">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold uppercase tracking-wider">
          <UiGlyph name="health" size={16} />
          <span>Pusat Deteksi Dini</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight leading-tight">
          Skrining Kesehatan
          <br />
          Terpandu
        </h1>
        <p className="text-xs sm:text-sm text-text-muted leading-relaxed">
          Jawab pertanyaan singkat untuk melihat tanda bahaya dan memahami kapan Anda perlu mencari bantuan medis.
        </p>
      </header>

      {conflictJourney && conflictJourney.existing.screening && (
        <FrostedGlassCard
          radius={20}
          padding="p-4"
          className="bg-amber-50/90 border-amber-200 space-y-2.5"
        >
          <p className="text-xs font-bold text-amber-950">
            Anda masih memiliki perjalanan aktif: {conflictJourney.existing.screening.moduleTitle}
          </p>
          <p className="text-[11px] text-amber-900 leading-relaxed">
            Apakah Anda ingin melanjutkan hasil sebelumnya atau memulai skrining baru untuk{' '}
            <strong>{conflictJourney.pendingModule.title}</strong>?
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href={buildScreeningReturnHref(conflictJourney.existing)}
              className="min-h-11 inline-flex items-center px-3.5 py-2 rounded-xl bg-white border border-amber-300 text-amber-950 text-xs font-bold hover:bg-amber-100/70 transition-colors"
            >
              Lanjutkan Sebelumnya
            </Link>
            <button
              type="button"
              onClick={() => onStartModule(conflictJourney.pendingModule, { ignoreConflict: true })}
              className="min-h-11 px-3.5 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              Mulai Skrining Baru
            </button>
          </div>
        </FrostedGlassCard>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Navigation Switcher: Katalog vs Riwayat */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => onActiveTabChange('catalog')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'catalog'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-text-muted hover:text-navy-800'
          }`}
        >
          Katalog Modul
        </button>
        <button
          type="button"
          onClick={() => onActiveTabChange('history')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'history'
              ? 'bg-teal-700 text-white shadow-xs'
              : 'text-text-muted hover:text-navy-800'
          }`}
        >
          <UiGlyph name="document" size={14} />
          <span>Riwayat & Tren Risiko</span>
        </button>
      </div>

      {activeTab === 'history' ? (
        <ScreeningHistoryTab
          repository={repository}
          modules={modules}
          onStartNewScreening={() => onActiveTabChange('catalog')}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded-2xl text-xs font-bold w-fit">
            <button
              type="button"
              onClick={() => onCategoryFilterChange('all')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer ${
                categoryFilter === 'all'
                  ? 'bg-white text-navy-800 shadow-xs'
                  : 'text-text-muted hover:text-navy-800'
              }`}
            >
              Semua ({modules.length})
            </button>
            <button
              type="button"
              onClick={() => onCategoryFilterChange('mild')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                categoryFilter === 'mild'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-text-muted hover:text-navy-800'
              }`}
            >
              <UiGlyph name="leaf" size={14} />
              <span>Keluhan Ringan ({mildCount})</span>
            </button>
            <button
              type="button"
              onClick={() => onCategoryFilterChange('chronic')}
              className={`px-3 py-1.5 rounded-xl transition-all cursor-pointer flex items-center gap-1 ${
                categoryFilter === 'chronic'
                  ? 'bg-teal-700 text-white shadow-xs'
                  : 'text-text-muted hover:text-navy-800'
              }`}
            >
              <UiGlyph name="health" size={14} />
              <span>Penyakit Prioritas ({chronicCount})</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredModules.map((mod) => {
              const isAvailable =
                mod.reviewStatus === 'approved_clinical' ||
                mod.reviewStatus === 'evidence_reviewed_public_preview';
              const isEvidencePreview = mod.reviewStatus === 'evidence_reviewed_public_preview';
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onStartModule(mod)}
                  disabled={!isAvailable}
                  aria-label={
                    isAvailable
                      ? `Mulai ${mod.title}`
                      : `${mod.title}, sedang menunggu tinjauan klinis`
                  }
                  className="group block text-left rounded-3xl focus:outline-none focus:ring-2 focus:ring-teal-500 active:scale-[0.98] transition-transform enabled:cursor-pointer disabled:cursor-not-allowed disabled:opacity-70"
                >
                  <FrostedGlassCard
                    radius={22}
                    padding="p-4 sm:p-5"
                    className="bg-white/90 hover:bg-white border-slate-200/90 hover:border-teal-300 transition-all shadow-xs h-full flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <UiGlyph name={getModuleIcon(mod.id)} size={23} className="text-sky-700" />
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                          {mod.category}
                        </span>
                      </div>
                      <h2 className="text-sm font-extrabold text-navy-800 group-hover:text-teal-700 transition-colors">
                        {mod.title}
                      </h2>
                      <p className="text-xs text-text-muted leading-relaxed line-clamp-3">
                        {mod.description}
                      </p>
                      {!isAvailable ? (
                        <p className="text-xs font-semibold text-amber-800">
                          Belum tersedia · menunggu tinjauan klinis
                        </p>
                      ) : isEvidencePreview ? (
                        <p className="text-xs font-semibold text-sky-800">
                          Pratinjau berbasis pedoman · bukan diagnosis
                        </p>
                      ) : null}
                    </div>

                    <div className="pt-4 flex items-center justify-between text-xs font-bold text-teal-700">
                      <span>{isAvailable ? 'Mulai Wawancara' : 'Belum tersedia'}</span>
                      <span className="group-hover:translate-x-1 transition-transform">
                        <ArrowRightIcon size={14} />
                      </span>
                    </div>
                  </FrostedGlassCard>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Quick Tools Access */}
      <div className="pt-2 border-t border-slate-200/80 space-y-2.5">
        <h2 className="text-xs font-bold text-navy-800 uppercase tracking-wider">
          Alat Cepat Pemeriksaan
        </h2>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <Link
            href="/app/scan"
            className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"
          >
            <UiGlyph name="document" size={20} className="mx-auto mb-1" />
            <span>Baca Lab</span>
          </Link>
          <Link
            href="/app/scan"
            className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"
          >
            <UiGlyph name="bandage" size={20} className="mx-auto mb-1" />
            <span>Cek Luka</span>
          </Link>
          <Link
            href="/app/radar"
            className="p-3 bg-white/80 hover:bg-white rounded-2xl border border-slate-200/90 text-navy-800 font-bold block"
          >
            <UiGlyph name="pin" size={20} className="mx-auto mb-1" />
            <span>Radar Faskes</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

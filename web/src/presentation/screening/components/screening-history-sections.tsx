'use client';

import type { ScreeningHistorySummary, ScreeningModule } from '@/domain/entities/screening';
import { FrostedGlassCard } from '../../components/frosted-glass-card';

export function HistoryOverviewCards({ summary }: { summary: ScreeningHistorySummary }) {
  return (
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <FrostedGlassCard className="p-4 flex flex-col justify-center">
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
            Total Skrining
          </span>
          <div className="text-2xl font-bold text-white flex items-baseline gap-2">
            <span>{summary.totalRecords}</span>
            <span className="text-xs text-slate-400 font-normal">pemeriksaan</span>
          </div>
        </FrostedGlassCard>

        <FrostedGlassCard className="p-4 flex flex-col justify-center">
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
            Perhatian Khusus
          </span>
          <div className="text-2xl font-bold flex items-baseline gap-2 text-rose-400">
            <span>{summary.highOrEmergencyCount}</span>
            <span className="text-xs text-rose-300 font-normal">
              {summary.highOrEmergencyCount > 0 ? 'risiko tinggi / darurat' : 'kondisi stabil'}
            </span>
          </div>
        </FrostedGlassCard>

        <FrostedGlassCard className="p-4 flex flex-col justify-center">
          <span className="text-xs font-medium text-slate-400 uppercase tracking-wider mb-1">
            Status Terakhir
          </span>
          <div className="text-sm font-semibold capitalize flex items-center gap-2">
            <span
              className={`inline-block w-2.5 h-2.5 rounded-full ${
                summary.latestRiskLevel === 'emergency' || summary.latestRiskLevel === 'high'
                  ? 'bg-rose-500'
                  : summary.latestRiskLevel === 'medium'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
            />
            <span className="text-white">
              {summary.latestRiskLevel ? `Risiko ${summary.latestRiskLevel}` : 'Belum Ada'}
            </span>
          </div>
        </FrostedGlassCard>
      </div>
  );
}

export function HistoryFilterToolbar({ categoryFilter, moduleFilter, modules, summary, onCategoryChange, onModuleChange }: {
  categoryFilter: 'all' | 'chronic' | 'mild';
  moduleFilter: string;
  modules: ScreeningModule[];
  summary: ScreeningHistorySummary | null;
  onCategoryChange: (cat: 'all' | 'chronic' | 'mild') => void;
  onModuleChange: (moduleId: string) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-800/80">
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            categoryFilter === 'all'
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Semua ({summary?.totalRecords ?? 0})
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('chronic')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            categoryFilter === 'chronic'
              ? 'bg-purple-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Penyakit Kronis
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('mild')}
          className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
            categoryFilter === 'mild'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          Keluhan Ringan
        </button>
      </div>

      {/* Specific Module Selector */}
      <div className="flex items-center gap-2">
        <label htmlFor="filter-module-select" className="text-xs text-slate-400 shrink-0">
          Modul:
        </label>
        <select
          id="filter-module-select"
          value={moduleFilter}
          onChange={(e) => onModuleChange(e.target.value)}
          className="w-full sm:w-auto px-3 py-1.5 text-xs rounded-xl bg-slate-800 border border-slate-700 text-slate-200 focus:outline-none focus:border-sky-500"
        >
          <option value="all">Semua Modul Skrining</option>
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function HistoryErrorCard({ error, onReload }: { error: string; onReload: () => void }) {
  return (
      <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/50 text-center">
        <p className="text-sm text-rose-300 mb-2">{error}</p>
        <button
          type="button"
          onClick={onReload}
          className="px-3 py-1.5 text-xs font-medium bg-rose-900/60 hover:bg-rose-800 text-white rounded-lg transition-colors"
        >
          Coba Muat Ulang
        </button>
      </div>
  );
}

export function HistoryEmptyState({ filtered, onStartNewScreening }: { filtered: boolean; onStartNewScreening: () => void }) {
  return (
      <FrostedGlassCard className="py-16 px-6 text-center flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-2xl text-sky-400 mb-4">
          📋
        </div>
        <h4 className="text-base font-semibold text-white mb-1.5">
          Belum Ada Riwayat Skrining Tersimpan
        </h4>
        <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
          {filtered
            ? 'Tidak ditemukan riwayat skrining untuk filter yang dipilih.'
            : 'Mulai pemeriksaan skrining mandiri pertama Anda untuk memantau kesehatan preventif dan tingkat risiko penyakit.'}
        </p>
        <button
          type="button"
          onClick={onStartNewScreening}
          className="px-5 py-2.5 rounded-xl text-xs font-semibold bg-sky-500 hover:bg-sky-400 text-white shadow-lg shadow-sky-500/20 transition-all flex items-center gap-2"
        >
          <span>Mulai Skrining Mandiri</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </button>
      </FrostedGlassCard>
  );
}

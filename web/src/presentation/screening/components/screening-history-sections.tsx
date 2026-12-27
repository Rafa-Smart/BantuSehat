'use client';

import type { ScreeningHistorySummary, ScreeningModule } from '@/domain/entities/screening';

export function HistoryOverviewCards({ summary }: { summary: ScreeningHistorySummary }) {
  return (
      <div className="grid w-full grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 flex flex-col justify-center">
          <span className="text-sm font-semibold text-text-muted mb-1.5">
            Total Skrining
          </span>
          <div className="text-3xl font-extrabold text-navy-800 flex items-baseline gap-2">
            <span>{summary.totalRecords}</span>
            <span className="text-sm text-text-muted font-medium">pemeriksaan</span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 flex flex-col justify-center">
          <span className="text-sm font-semibold text-text-muted mb-1.5">
            Perhatian Khusus
          </span>
          <div className="text-3xl font-extrabold flex items-baseline gap-2 text-rose-600">
            <span>{summary.highOrEmergencyCount}</span>
            <span className="text-sm text-rose-600 font-medium">
              {summary.highOrEmergencyCount > 0 ? 'risiko tinggi / darurat' : 'kondisi stabil'}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5 flex flex-col justify-center">
          <span className="text-sm font-semibold text-text-muted mb-1.5">
            Status Terakhir
          </span>
          <div className="text-lg font-bold capitalize flex items-center gap-2">
            <span
              className={`inline-block w-3 h-3 rounded-full ${
                summary.latestRiskLevel === 'emergency' || summary.latestRiskLevel === 'high'
                  ? 'bg-rose-500'
                  : summary.latestRiskLevel === 'medium'
                    ? 'bg-amber-500'
                    : 'bg-emerald-500'
              }`}
            />
            <span className="text-navy-800">
              {summary.latestRiskLevel ? `Risiko ${summary.latestRiskLevel}` : 'Belum Ada'}
            </span>
          </div>
        </div>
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
    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-sm">
      <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-slate-100">
        <button
          type="button"
          onClick={() => onCategoryChange('all')}
          className={`min-h-11 px-4 py-2 text-sm font-bold rounded-xl transition-colors ${
            categoryFilter === 'all'
              ? 'bg-sky-500 text-white shadow-sm'
              : 'text-text-muted hover:bg-white hover:text-navy-800'
          }`}
        >
          Semua ({summary?.totalRecords ?? 0})
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('chronic')}
          className={`min-h-11 px-4 py-2 text-sm font-bold rounded-xl transition-colors ${
            categoryFilter === 'chronic'
              ? 'bg-purple-600 text-white shadow-sm'
              : 'text-text-muted hover:bg-white hover:text-navy-800'
          }`}
        >
          Penyakit Kronis
        </button>
        <button
          type="button"
          onClick={() => onCategoryChange('mild')}
          className={`min-h-11 px-4 py-2 text-sm font-bold rounded-xl transition-colors ${
            categoryFilter === 'mild'
              ? 'bg-sky-600 text-white shadow-sm'
              : 'text-text-muted hover:bg-white hover:text-navy-800'
          }`}
        >
          Keluhan Ringan
        </button>
      </div>

      {/* Specific Module Selector */}
      <div className="flex items-center gap-2">
        <label htmlFor="filter-module-select" className="text-sm font-semibold text-text-muted shrink-0">
          Modul:
        </label>
        <select
          id="filter-module-select"
          value={moduleFilter}
          onChange={(e) => onModuleChange(e.target.value)}
          className="w-full sm:w-auto min-h-11 px-3 py-2 text-sm rounded-xl bg-white border border-slate-300 text-navy-800 focus:outline-none focus:border-sky-500"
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
      <div className="p-5 rounded-2xl bg-rose-50 border border-rose-200 text-center">
        <p className="text-base text-rose-700 mb-3">{error}</p>
        <button
          type="button"
          onClick={onReload}
          className="min-h-11 px-4 py-2 text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl transition-colors"
        >
          Coba Muat Ulang
        </button>
      </div>
  );
}

export function HistoryEmptyState({ filtered, onStartNewScreening }: { filtered: boolean; onStartNewScreening: () => void }) {
  return (
      <div className="rounded-2xl border border-slate-200 bg-white shadow-sm py-14 px-6 text-center flex flex-col items-center">
        <div className="w-14 h-14 rounded-2xl bg-sky-50 border border-sky-200 flex items-center justify-center text-3xl mb-4">
          📋
        </div>
        <h4 className="text-lg font-bold text-navy-800 mb-2">
          Belum Ada Riwayat Skrining Tersimpan
        </h4>
        <p className="text-base text-text-muted max-w-md mb-6 leading-relaxed">
          {filtered
            ? 'Tidak ditemukan riwayat skrining untuk filter yang dipilih.'
            : 'Mulai pemeriksaan skrining mandiri pertama Anda untuk memantau kesehatan preventif dan tingkat risiko penyakit.'}
        </p>
        <button
          type="button"
          onClick={onStartNewScreening}
          className="min-h-12 px-6 py-2.5 rounded-xl text-sm font-bold bg-navy-800 hover:bg-navy-700 text-white shadow-sm transition-all flex items-center gap-2"
        >
          <span>Mulai Skrining Mandiri</span>
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </button>
      </div>
  );
}

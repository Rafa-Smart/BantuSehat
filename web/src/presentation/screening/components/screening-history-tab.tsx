'use client';

import React, { useCallback, useEffect, useState } from 'react';
import type {
  ScreeningHistorySummary,
  ScreeningModule,
  ScreeningRecord,
} from '@/domain/entities/screening';
import { GetScreeningHistoryUseCase } from '@/domain/usecases/get-screening-history';
import { DeleteScreeningRecordUseCase } from '@/domain/usecases/delete-screening-record';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningHistoryCard } from './screening-history-card';
import { ScreeningHistoryDetailModal } from './screening-history-detail-modal';
import { FrostedGlassCard } from '../../components/frosted-glass-card';

export interface ScreeningHistoryTabProps {
  repository: IScreeningRepository;
  modules: ScreeningModule[];
  onStartNewScreening: () => void;
}

export function ScreeningHistoryTab({
  repository,
  modules,
  onStartNewScreening,
}: ScreeningHistoryTabProps) {
  const [records, setRecords] = useState<ScreeningRecord[]>([]);
  const [summary, setSummary] = useState<ScreeningHistorySummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'chronic' | 'mild'>('all');
  const [moduleFilter, setModuleFilter] = useState<string>('all');
  const [reloadKey, setReloadKey] = useState<number>(0);

  // Modal and deletion states
  const [detailRecord, setDetailRecord] = useState<ScreeningRecord | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    let ignore = false;
    const getHistoryUseCase = new GetScreeningHistoryUseCase(repository);
    const mod = moduleFilter !== 'all' ? moduleFilter : undefined;
    const cat = categoryFilter !== 'all' ? categoryFilter : undefined;

    getHistoryUseCase
      .execute(mod, cat)
      .then((result) => {
        if (!ignore) {
          setRecords(result.records);
          setSummary(result.summary);
          setIsLoading(false);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!ignore) {
          const msg = err instanceof Error ? err.message : 'Gagal memuat riwayat pemeriksaan.';
          setError(msg);
          setIsLoading(false);
        }
      });

    return () => {
      ignore = true;
    };
  }, [repository, moduleFilter, categoryFilter, reloadKey]);

  const handleCategoryChange = (cat: 'all' | 'chronic' | 'mild') => {
    setCategoryFilter(cat);
    setIsLoading(true);
  };

  const handleModuleChange = (mod: string) => {
    setModuleFilter(mod);
    setIsLoading(true);
  };

  const handleReload = () => {
    setIsLoading(true);
    setReloadKey((k) => k + 1);
  };

  const handleDelete = async (recordId: string) => {
    if (!window.confirm('Hapus riwayat skrining ini secara permanen dari rekam medis Anda?')) {
      return;
    }
    setDeletingId(recordId);
    try {
      const deleteUseCase = new DeleteScreeningRecordUseCase(repository);
      const success = await deleteUseCase.execute(recordId);
      if (success) {
        setRecords((prev) => prev.filter((r) => r.id !== recordId));
        if (summary) {
          setSummary({
            ...summary,
            totalRecords: Math.max(0, summary.totalRecords - 1),
          });
        }
      }
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Gagal menghapus riwayat skrining.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      {summary && summary.totalRecords > 0 && (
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
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-800/80">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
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
            onClick={() => setCategoryFilter('chronic')}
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
            onClick={() => setCategoryFilter('mild')}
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
            onChange={(e) => setModuleFilter(e.target.value)}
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

      {/* Loading & Error States */}
      {isLoading && (
        <div className="py-16 text-center">
          <div className="inline-block w-8 h-8 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mb-3" />
          <p className="text-sm text-slate-400">Memuat riwayat skrining mandiri...</p>
        </div>
      )}

      {error && !isLoading && (
        <div className="p-4 rounded-xl bg-rose-950/40 border border-rose-800/50 text-center">
          <p className="text-sm text-rose-300 mb-2">{error}</p>
          <button
            type="button"
            onClick={handleReload}
            className="px-3 py-1.5 text-xs font-medium bg-rose-900/60 hover:bg-rose-800 text-white rounded-lg transition-colors"
          >
            Coba Muat Ulang
          </button>
        </div>
      )}

      {/* Empty State */}
      {!isLoading && !error && records.length === 0 && (
        <FrostedGlassCard className="py-16 px-6 text-center flex flex-col items-center">
          <div className="w-14 h-14 rounded-2xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-2xl text-sky-400 mb-4">
            📋
          </div>
          <h4 className="text-base font-semibold text-white mb-1.5">
            Belum Ada Riwayat Skrining Tersimpan
          </h4>
          <p className="text-sm text-slate-400 max-w-md mb-6 leading-relaxed">
            {categoryFilter !== 'all' || moduleFilter !== 'all'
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
      )}

      {/* Records Grid */}
      {!isLoading && !error && records.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {records.map((record) => (
            <ScreeningHistoryCard
              key={record.id}
              record={record}
              onViewDetail={setDetailRecord}
              onDelete={handleDelete}
              isDeleting={deletingId === record.id}
            />
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <ScreeningHistoryDetailModal
        record={detailRecord}
        onClose={() => setDetailRecord(null)}
      />
    </div>
  );
}

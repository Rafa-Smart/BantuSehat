'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import React from 'react';
import type { ScreeningModule } from '@/domain/entities/screening';
import type { IScreeningRepository } from '@/domain/repositories/screening-repository';
import { ScreeningHistoryCard } from './screening-history-card';
import { ScreeningHistoryDetailModal } from './screening-history-detail-modal';
import {
  HistoryEmptyState,
  HistoryErrorCard,
  HistoryFilterToolbar,
  HistoryOverviewCards,
} from './screening-history-sections';
import { useScreeningHistory } from './use-screening-history';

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
  const h = useScreeningHistory(repository);
  const { summary, isLoading, error, records } = h;

  return (
    <div className="space-y-6">
      {/* Overview Stat Cards */}
      {summary && summary.totalRecords > 0 && <HistoryOverviewCards summary={summary} />}

      {/* Filter Toolbar */}
      <HistoryFilterToolbar
        categoryFilter={h.categoryFilter}
        moduleFilter={h.moduleFilter}
        modules={modules}
        summary={summary}
        onCategoryChange={h.setCategoryFilter}
        onModuleChange={h.setModuleFilter}
      />

      {/* Loading & Error States */}
      {isLoading && (
        <LoadingSkeleton variant="list" label="Memuat riwayat skrining mandiri" />
      )}

      {error && !isLoading && <HistoryErrorCard error={error} onReload={h.handleReload} />}

      {/* Empty State */}
      {!isLoading && !error && records.length === 0 && (
        <HistoryEmptyState
          filtered={h.categoryFilter !== 'all' || h.moduleFilter !== 'all'}
          onStartNewScreening={onStartNewScreening}
        />
      )}

      {/* Records Grid */}
      {!isLoading && !error && records.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {records.map((record) => (
            <ScreeningHistoryCard
              key={record.id}
              record={record}
              onViewDetail={h.setDetailRecord}
              onDelete={h.handleDelete}
              isDeleting={h.deletingId === record.id}
            />
          ))}
        </div>
      )}

      {/* Detail Modal */}
      <ScreeningHistoryDetailModal
        record={h.detailRecord}
        onClose={() => h.setDetailRecord(null)}
      />
    </div>
  );
}

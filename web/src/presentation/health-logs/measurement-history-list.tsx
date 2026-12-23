import type { MeasurementRecordDto } from '@/composition/measurements';
import { WorkspacePanel } from '@/presentation/workspace/workspace-panel';

/** Daftar riwayat terbaru log kesehatan (setara "Riwayat Terbaru" di Flutter). */
export function MeasurementHistoryList({
  title = 'Riwayat Terbaru',
  emptyText,
  records,
  primary,
  secondary,
}: {
  title?: string;
  emptyText: string;
  records: readonly MeasurementRecordDto[];
  primary: (record: MeasurementRecordDto) => string;
  secondary: (record: MeasurementRecordDto) => string;
}) {
  return (
    <WorkspacePanel className="p-4 sm:p-6">
      <h2 className="text-sm font-bold text-navy-800">{title}</h2>
      {records.length === 0 ? (
        <p className="mt-2 text-xs text-text-muted">{emptyText}</p>
      ) : (
        <ul className="mt-2 divide-y divide-slate-100">
          {records.map((r) => (
            <li key={r.id} className="py-2">
              <p className="text-sm font-bold text-navy-800">{primary(r)}</p>
              <p className="text-xs text-text-muted">
                {[secondary(r), r.measured_at.slice(0, 16).replace('T', ' ')].filter(Boolean).join(' • ')}
              </p>
            </li>
          ))}
        </ul>
      )}
    </WorkspacePanel>
  );
}

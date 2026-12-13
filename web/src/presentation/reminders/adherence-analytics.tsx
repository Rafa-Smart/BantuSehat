import type { PatientAdherenceLog, computeAdherenceStats } from '@/domain/entities/reminder';

interface AdherenceAnalyticsProps {
  stats: ReturnType<typeof computeAdherenceStats>;
  adherenceLogs: PatientAdherenceLog[];
}

export function AdherenceAnalytics({ stats, adherenceLogs }: AdherenceAnalyticsProps) {
  return (
    <div className="space-y-6">
      {/* Summary Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-surface-pure border border-sky-200 shadow-xs">
          <div className="text-[11px] font-bold text-sky-600 uppercase tracking-wider">
            Kepatuhan Terapi
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-1">
            {stats.totalLogs > 0 ? `${stats.percentage}%` : '—'}
          </div>
          <p className="text-xs text-text-muted mt-0.5">{stats.totalLogs > 0 ? 'Berdasarkan konfirmasi minum obat' : 'Belum ada aktivitas yang dicatat'}</p>
        </div>

        <div className="p-5 rounded-2xl bg-surface-pure border border-emerald-200 shadow-xs">
          <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider">
            Streak Disiplin
          </div>
          <div className="text-3xl font-extrabold text-emerald-700 mt-1">
            {stats.streak} Hari
          </div>
          <p className="text-xs text-text-muted mt-0.5">Hari berturut-turut tanpa terlewat</p>
        </div>

        <div className="p-5 rounded-2xl bg-surface-pure border border-slate-200 shadow-xs">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
            Total Selesai Dilakukan
          </div>
          <div className="text-3xl font-extrabold text-navy-900 mt-1">
            {stats.takenCount} kali
          </div>
          <p className="text-xs text-text-muted mt-0.5">Tercatat dalam riwayat kesehatan</p>
        </div>
      </div>

      {/* Activity Log */}
      <div className="p-5 bg-surface-pure border border-sky-200 rounded-2xl shadow-xs space-y-3">
        <h2 className="text-sm font-bold text-navy-900">
          Riwayat Kepatuhan Terbaru
        </h2>
        {adherenceLogs.length > 0 ? (
          <div className="divide-y divide-slate-100 text-xs">
            {adherenceLogs.slice(0, 10).map((log) => (
              <div key={log.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-xs">
                    ✓
                  </span>
                  <div>
                    <div className="font-bold text-navy-900">{log.reminderTitle}</div>
                    <div className="text-[11px] text-text-muted">Telah dikonfirmasi diminum/dirawat</div>
                  </div>
                </div>
                <div className="text-right text-[11px] font-mono text-text-muted">
                  <div>{log.actionDateIso}</div>
                  <div>{log.actionTime} WIB</div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-text-muted py-4 text-center">
            Belum ada aktivitas konfirmasi kepatuhan yang tercatat.
          </p>
        )}
      </div>
    </div>
  );
}

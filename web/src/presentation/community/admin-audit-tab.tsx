'use client';

import type { AdminAuditLog, AdminUsage } from '@/composition/community';
import { formatCommunityDateTime } from '@/domain/community/community-format';

interface AdminAuditTabProps {
  usage: AdminUsage | null;
  auditLogs: AdminAuditLog[];
}

export function AdminAuditTab({ usage, auditLogs }: AdminAuditTabProps) {
  return (
      <div className="space-y-6">
        {usage && (
          <div className="rounded-[28px] bg-white p-4 sm:p-6">
            <h2 className="text-lg font-bold text-navy-900">
              Kapasitas konsultasi {usage.month}
            </h2>
            <p className="mt-2 text-3xl font-bold text-teal-800">
              {usage.reserved_sessions} / {usage.booking_limit} sesi
            </p>
            <div
              role="progressbar"
              aria-label="Pemakaian kuota sesi"
              aria-valuemin={0}
              aria-valuemax={usage.booking_limit}
              aria-valuenow={usage.reserved_sessions}
              className="mt-3 h-2.5 overflow-hidden rounded-full bg-sky-100"
            >
              <div
                className={`h-full rounded-full ${usage.booking_limit > 0 && usage.reserved_sessions / usage.booking_limit >= 0.9 ? 'bg-rose-600' : 'bg-teal-700'}`}
                style={{ width: `${usage.booking_limit > 0 ? Math.min(100, (usage.reserved_sessions / usage.booking_limit) * 100) : 0}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-text-muted">
              Perkiraan {usage.estimated_reserved_participant_minutes} menit peserta dipesan.
              Cocokkan pemakaian aktual di dashboard Daily.
            </p>
          </div>
        )}

        <section className="rounded-[28px] bg-white p-4 sm:p-6">
          <h2 className="text-xl font-bold text-navy-900">Log audit moderasi (25 terbaru)</h2>
          <div className="mt-4 space-y-2">
            {auditLogs.length === 0 && (
              <p className="text-sm text-text-muted">Belum ada catatan audit.</p>
            )}
            {auditLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-100 p-3.5 text-sm"
              >
                <div>
                  <span className="font-bold text-navy-900">{log.actor_name || 'Admin'}</span>{' '}
                  · <span className="font-semibold text-sky-700">{log.action}</span>
                  {log.detail ? ` — ${log.detail}` : ''}
                </div>
                <span className="text-xs text-text-muted sm:text-sm">{formatCommunityDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
  );
}

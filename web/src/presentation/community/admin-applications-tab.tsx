'use client';

import { useState } from 'react';
import { countApplicationsByStatus } from '@/domain/community/doctor-application-view';
import { KKI_CHECK_URL, parseLicenseReference, professionTypeLabel } from '@/domain/community/doctor-credentials';
import { formatCommunityDateTime } from '@/domain/community/community-format';
import type { AdminApplication } from '@/composition/community';

interface AdminApplicationsTabProps {
  applications: AdminApplication[];
  filteredApps: AdminApplication[];
  pendingCount: number;
  appFilter: 'pending' | 'rejected';
  setAppFilter: (filter: 'pending' | 'rejected') => void;
  notes: Record<string, string>;
  setNotes: (update: (prev: Record<string, string>) => Record<string, string>) => void;
  reviewDoctor: (id: string, approved: boolean) => Promise<void>;
}

function Detail({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={`min-w-0 ${wide ? 'col-span-2 sm:col-span-1' : ''}`}>
      <dt className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{label}</dt>
      <dd className="mt-0.5 break-words text-sm font-semibold text-navy-900">{children}</dd>
    </div>
  );
}

function CopyButton({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard diblokir: admin tetap bisa menyalin manual dari teks.
    }
  }
  return (
    <button type="button" onClick={() => void copy()} className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-700">
      {copied ? 'Tersalin' : 'Salin'}
    </button>
  );
}

function ApplicationCard({ app, note, onNote, reviewDoctor }: {
  app: AdminApplication; note: string; onNote: (value: string) => void;
  reviewDoctor: (id: string, approved: boolean) => Promise<void>;
}) {
  const license = parseLicenseReference(app.license_reference);
  return (
    <article className="rounded-2xl border border-sky-100 bg-white p-4 sm:p-5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-bold text-navy-900">{app.legal_name || app.display_name}</h3>
          {app.legal_name && app.legal_name !== app.display_name && (
            <p className="text-xs text-text-muted">Nama akun: {app.display_name}</p>
          )}
        </div>
        <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${app.has_proof ? 'bg-teal-50 text-teal-800' : 'bg-amber-100 text-amber-900'}`}>
          {app.has_proof ? 'Bukti tersedia' : 'Belum unggah bukti'}
        </span>
      </header>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Detail label="Jenis profesi">{professionTypeLabel(app.profession_type)}</Detail>
        <Detail label="Profesi">{app.specialty || '-'}</Detail>
        <Detail wide label="Nomor STR (dipakai untuk cek KKI)">
          {license.str || <span className="text-amber-800">Tidak dicantumkan</span>}
          {license.str && <CopyButton value={license.str} />}
        </Detail>
        <Detail label="Nomor SIP">{license.sip || '-'}</Detail>
        {app.updated_at && (
          <Detail wide label={app.doctor_status === 'rejected' ? 'Ditolak pada' : 'Diajukan pada'}>
            {formatCommunityDateTime(app.updated_at)}
          </Detail>
        )}
      </dl>
      {!license.str && (
        <p className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          Dokter hanya mencantumkan SIP. KKI hanya bisa mencari lewat nomor STR, jadi minta dokter melengkapi STR
          (tolak dengan catatan, lalu dokter bisa mengajukan ulang).
        </p>
      )}

      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <a
          href={KKI_CHECK_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-full bg-navy-900 px-4 py-2.5 text-center text-xs font-bold text-white"
        >
          Cek validitas di KKI ↗
        </a>
        {app.has_proof && (
          <a
            href={`/api/healty/community/admin/applications/${app.user_id}/proof`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-full border border-sky-200 px-4 py-2.5 text-center text-xs font-bold text-sky-700"
          >
            Lihat bukti privat
          </a>
        )}
      </div>
      <p className="mt-2 text-xs text-text-muted">
        Di situs KKI pilih jenis profesi di atas, tipe pencarian &ldquo;No STR&rdquo;, tempel nomor STR yang disalin, lalu cocokkan nama dan profesi dengan foto bukti.
      </p>

      <input
        type="text"
        value={note}
        onChange={(e) => onNote(e.target.value)}
        aria-label="Catatan verifikasi atau alasan penolakan"
        placeholder="Catatan verifikasi (min. 5 karakter jika ditolak)"
        className="mt-4 w-full rounded-xl border border-sky-200 px-3.5 py-2.5 text-sm outline-none focus:border-sky-500"
      />
      <div className="mt-3 grid grid-cols-2 gap-2 sm:flex">
        <button
          type="button"
          disabled={!app.has_proof}
          onClick={() => void reviewDoctor(app.user_id, true)}
          className="rounded-full bg-teal-700 px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40"
        >
          Setujui
        </button>
        <button
          type="button"
          onClick={() => void reviewDoctor(app.user_id, false)}
          className="rounded-full border border-rose-200 px-5 py-2.5 text-sm font-bold text-rose-700"
        >
          Tolak
        </button>
      </div>
    </article>
  );
}

export function AdminApplicationsTab({ applications, filteredApps, pendingCount, appFilter, setAppFilter, notes, setNotes, reviewDoctor }: AdminApplicationsTabProps) {
  return (
    <section className="rounded-[28px] bg-white p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-navy-900">Pengajuan dokter</h2>
        <div className="flex gap-1 rounded-full bg-sky-50 p-1 text-xs font-bold">
          {(['pending', 'rejected'] as const).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setAppFilter(key)}
              className={`rounded-full px-3 py-1.5 ${appFilter === key ? 'bg-navy-900 text-white' : 'text-text-muted'}`}
            >
              {key === 'pending'
                ? `Menunggu (${pendingCount})`
                : `Ditolak (${countApplicationsByStatus(applications, 'rejected')})`}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {filteredApps.length === 0 && (
          <p className="text-sm text-text-muted">Tidak ada pengajuan pada kategori ini.</p>
        )}
        {filteredApps.map((app) => (
          <ApplicationCard
            key={app.user_id}
            app={app}
            note={notes[app.user_id] ?? ''}
            onNote={(value) => setNotes((prev) => ({ ...prev, [app.user_id]: value }))}
            reviewDoctor={reviewDoctor}
          />
        ))}
      </div>
    </section>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  countApplicationsByStatus,
  filterDoctorApplications,
} from '@/data/community/doctor-application-view';
import {
  communityJson,
  communityRequest,
  type AdminApplication,
  type AdminAuditLog,
  type AdminCommentReport,
  type AdminReport,
  type AdminUsage,
  type CommunityMember,
} from '@/data/community/community-api';

type AdminTab = 'applications' | 'doctors' | 'reports' | 'audit';

const formatTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function AdminDashboard() {
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('applications');
  const [appFilter, setAppFilter] = useState<'pending' | 'rejected'>('pending');

  const [applications, setApplications] = useState<AdminApplication[]>([]);
  const [doctors, setDoctors] = useState<AdminApplication[]>([]);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [commentReports, setCommentReports] = useState<AdminCommentReport[]>([]);
  const [usage, setUsage] = useState<AdminUsage | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [doctorQuery, setDoctorQuery] = useState('');
  const [message, setMessage] = useState('');

  const load = useCallback(async () => {
    try {
      const profile = await communityRequest<CommunityMember>('/me');
      setMe(profile);
      if (profile.role !== 'admin') return;
      const [apps, docs, incomingPosts, incomingComments, currentUsage, logs] = await Promise.all([
        communityRequest<AdminApplication[]>('/admin/applications'),
        communityRequest<AdminApplication[]>('/admin/doctors'),
        communityRequest<AdminReport[]>('/admin/reports'),
        communityRequest<AdminCommentReport[]>('/admin/comment-reports'),
        communityRequest<AdminUsage>('/admin/usage'),
        communityRequest<AdminAuditLog[]>('/admin/audit?limit=25'),
      ]);
      setApplications(apps);
      setDoctors(docs);
      setReports(incomingPosts);
      setCommentReports(incomingComments);
      setUsage(currentUsage);
      setAuditLogs(logs);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Dashboard admin belum tersedia.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function reviewDoctor(id: string, approved: boolean) {
    const note = (notes[id] ?? '').trim();
    if (!approved && note.length < 5) {
      setMessage('Sertakan alasan penolakan minimal 5 karakter pada kolom catatan.');
      return;
    }
    try {
      await communityRequest(
        `/admin/applications/${id}/review`,
        communityJson('POST', { approved, note }),
      );
      setNotes((prev) => ({ ...prev, [id]: '' }));
      await load();
      setMessage(approved ? 'Dokter disetujui dan masuk direktori.' : 'Pengajuan ditolak dengan catatan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Verifikasi gagal.');
    }
  }

  async function toggleDoctorSuspension(doc: AdminApplication, suspended: boolean) {
    const note = (notes[doc.user_id] ?? '').trim();
    if (suspended && note.length < 5) {
      setMessage('Sertakan alasan penangguhan minimal 5 karakter.');
      return;
    }
    try {
      await communityRequest(
        `/admin/doctors/${doc.user_id}/status`,
        communityJson('POST', { suspended, note }),
      );
      setNotes((prev) => ({ ...prev, [doc.user_id]: '' }));
      await load();
      setMessage(suspended ? 'Akun dokter ditangguhkan.' : 'Akun dokter diaktifkan kembali.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Status dokter gagal diubah.');
    }
  }

  async function reviewPostReport(id: string, hide: boolean) {
    try {
      await communityRequest(`/admin/reports/${id}/review`, communityJson('POST', { hide }));
      await load();
      setMessage(hide ? 'Posting disembunyikan.' : 'Laporan posting diabaikan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Laporan gagal diproses.');
    }
  }

  async function reviewCommentReport(id: string, hide: boolean) {
    try {
      await communityRequest(
        `/admin/comment-reports/${id}/review`,
        communityJson('POST', { hide }),
      );
      await load();
      setMessage(hide ? 'Komentar disembunyikan.' : 'Laporan komentar diabaikan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Laporan komentar gagal diproses.');
    }
  }

  const filteredApps = useMemo(
    () => filterDoctorApplications(applications, appFilter),
    [applications, appFilter],
  );

  const pendingCount = countApplicationsByStatus(applications, 'pending');
  const openReportCount = reports.length + commentReports.length;

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-16">
      <div className="rounded-[32px] bg-navy-900 p-8 text-white">
        <p className="text-sm font-semibold text-sky-200">Pengelolaan BantuSehat</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Dashboard admin</h1>
        <p className="mt-2 text-sm text-sky-100">
          Verifikasi dokter, kelola dokter aktif, moderasi laporan posting/komentar, dan pantau kuota Daily.
        </p>
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      {loading ? (
        <div className="rounded-2xl bg-white p-8 text-center text-sm text-text-muted">
          Memeriksa otorisasi admin…
        </div>
      ) : me?.role !== 'admin' ? (
        <div className="rounded-2xl bg-white p-6 text-text-body">
          Akses hanya untuk admin BantuSehat yang ditetapkan pada server.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-sky-100 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-amber-700">
                Verifikasi Menunggu
              </p>
              <p className="mt-2 text-3xl font-extrabold text-navy-900">{pendingCount}</p>
            </div>
            <div className="rounded-2xl border border-sky-100 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                Dokter Aktif
              </p>
              <p className="mt-2 text-3xl font-extrabold text-teal-800">
                {doctors.filter((d) => d.doctor_status !== 'suspended').length}
              </p>
            </div>
            <div className="rounded-2xl border border-sky-100 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-rose-700">
                Laporan Terbuka
              </p>
              <p className="mt-2 text-3xl font-extrabold text-rose-700">{openReportCount}</p>
            </div>
            <div className="rounded-2xl border border-sky-100 bg-white p-5">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-700">
                Sisa Slot Daily Bulan Ini
              </p>
              <p className="mt-2 text-3xl font-extrabold text-navy-900">
                {usage ? usage.remaining_booking_slots : '-'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                ['applications', `Verifikasi Dokter (${pendingCount})`],
                ['doctors', `Dokter Aktif (${doctors.length})`],
                ['reports', `Moderasi Laporan (${openReportCount})`],
                ['audit', 'Kapasitas & Log Audit'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                  activeTab === tab
                    ? 'bg-navy-900 text-white'
                    : 'border border-sky-200 bg-white text-navy-900 hover:bg-sky-50'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'applications' && (
            <section className="rounded-[28px] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-navy-900">Pengajuan dokter</h2>
                <div className="flex gap-1 rounded-full bg-sky-50 p-1 text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setAppFilter('pending')}
                    className={`rounded-full px-3 py-1.5 ${
                      appFilter === 'pending' ? 'bg-navy-900 text-white' : 'text-text-muted'
                    }`}
                  >
                    Menunggu ({pendingCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAppFilter('rejected')}
                    className={`rounded-full px-3 py-1.5 ${
                      appFilter === 'rejected' ? 'bg-navy-900 text-white' : 'text-text-muted'
                    }`}
                  >
                    Ditolak ({countApplicationsByStatus(applications, 'rejected')})
                  </button>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {filteredApps.length === 0 && (
                  <p className="text-sm text-text-muted">Tidak ada pengajuan pada kategori ini.</p>
                )}
                {filteredApps.map((app) => (
                  <article key={app.user_id} className="rounded-2xl border border-sky-100 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-bold text-navy-900">{app.display_name}</h3>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                          app.has_proof ? 'bg-teal-50 text-teal-800' : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {app.has_proof ? 'Bukti tersedia' : 'Belum unggah bukti'}
                      </span>
                    </div>
                    <p className="mt-1 text-sm text-text-body">
                      {app.specialty} · Referensi izin: {app.license_reference}
                    </p>
                    {app.has_proof && (
                      <a
                        href={`/api/healty/community/admin/applications/${app.user_id}/proof`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-block text-sm font-bold text-sky-700 underline"
                      >
                        Lihat bukti privat
                      </a>
                    )}
                    <div className="mt-3">
                      <input
                        type="text"
                        value={notes[app.user_id] ?? ''}
                        onChange={(e) => setNotes((prev) => ({ ...prev, [app.user_id]: e.target.value }))}
                        placeholder="Catatan verifikasi atau alasan penolakan (wajib min. 5 karakter jika ditolak)"
                        className="w-full rounded-xl border border-sky-200 px-3 py-2 text-xs"
                      />
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={!app.has_proof}
                        onClick={() => void reviewDoctor(app.user_id, true)}
                        className="rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
                      >
                        Setujui
                      </button>
                      <button
                        type="button"
                        onClick={() => void reviewDoctor(app.user_id, false)}
                        className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
                      >
                        Tolak
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          )}

          {activeTab === 'doctors' && (
            <section className="rounded-[28px] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-xl font-bold text-navy-900">Manajemen dokter aktif &amp; ditangguhkan</h2>
                <input
                  type="search"
                  value={doctorQuery}
                  onChange={(e) => setDoctorQuery(e.target.value)}
                  placeholder="Cari nama atau spesialisasi dokter…"
                  className="w-full max-w-xs rounded-full border border-sky-200 px-4 py-2 text-xs text-navy-900 outline-none focus:border-sky-500"
                />
              </div>
              <div className="mt-5 space-y-4">
                {doctors.length === 0 && (
                  <p className="text-sm text-text-muted">Belum ada dokter terverifikasi.</p>
                )}
                {doctors
                  .filter((doc) => {
                    const q = doctorQuery.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      doc.display_name.toLowerCase().includes(q) ||
                      (doc.specialty ?? '').toLowerCase().includes(q)
                    );
                  })
                  .map((doc) => {
                  const isSuspended = doc.doctor_status === 'suspended';
                  return (
                    <article key={doc.user_id} className="rounded-2xl border border-sky-100 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-bold text-navy-900">{doc.display_name}</h3>
                          <p className="text-xs text-text-muted">
                            {doc.specialty} · {doc.license_reference}
                          </p>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${
                            isSuspended ? 'bg-rose-100 text-rose-900' : 'bg-teal-50 text-teal-800'
                          }`}
                        >
                          {isSuspended ? 'Ditangguhkan' : 'Aktif'}
                        </span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <input
                          type="text"
                          value={notes[doc.user_id] ?? ''}
                          onChange={(e) => setNotes((prev) => ({ ...prev, [doc.user_id]: e.target.value }))}
                          placeholder="Catatan penangguhan / aktivasi kembali…"
                          className="min-w-0 flex-1 rounded-xl border border-sky-200 px-3 py-2 text-xs"
                        />
                        {isSuspended ? (
                          <button
                            type="button"
                            onClick={() => void toggleDoctorSuspension(doc, false)}
                            className="rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white"
                          >
                            Aktifkan Kembali
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void toggleDoctorSuspension(doc, true)}
                            className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
                          >
                            Tangguhkan
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {activeTab === 'reports' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-[28px] bg-white p-6">
                <h2 className="text-xl font-bold text-navy-900">
                  Laporan posting <span className="text-sky-700">{reports.length}</span>
                </h2>
                <div className="mt-5 space-y-4">
                  {reports.length === 0 && (
                    <p className="text-sm text-text-muted">Belum ada laporan posting terbuka.</p>
                  )}
                  {reports.map((report) => (
                    <article key={report.id} className="rounded-2xl border border-sky-100 p-4">
                      <p className="text-sm font-semibold text-navy-900">{report.reason}</p>
                      <p className="mt-2 whitespace-pre-wrap rounded-xl bg-sky-50 p-3 text-sm text-text-body">
                        {report.post_caption ?? 'Posting tidak tersedia'}
                      </p>
                      {report.post_image_url && (
                        <a
                          href={report.post_image_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-2 inline-block text-xs font-bold text-sky-700 underline"
                        >
                          Lihat foto posting
                        </a>
                      )}
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void reviewPostReport(report.id, true)}
                          className="rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white"
                        >
                          Sembunyikan
                        </button>
                        <button
                          type="button"
                          onClick={() => void reviewPostReport(report.id, false)}
                          className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900"
                        >
                          Abaikan
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>

              <section className="rounded-[28px] bg-white p-6">
                <h2 className="text-xl font-bold text-navy-900">
                  Laporan komentar <span className="text-sky-700">{commentReports.length}</span>
                </h2>
                <div className="mt-5 space-y-4">
                  {commentReports.length === 0 && (
                    <p className="text-sm text-text-muted">Belum ada laporan komentar terbuka.</p>
                  )}
                  {commentReports.map((report) => (
                    <article key={report.id} className="rounded-2xl border border-sky-100 p-4">
                      <p className="text-sm font-semibold text-navy-900">{report.reason}</p>
                      <p className="mt-2 whitespace-pre-wrap rounded-xl bg-sky-50 p-3 text-sm text-text-body">
                        {report.comment_body ?? 'Komentar tidak tersedia'}
                      </p>
                      <div className="mt-4 flex gap-2">
                        <button
                          type="button"
                          onClick={() => void reviewCommentReport(report.id, true)}
                          className="rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white"
                        >
                          Sembunyikan komentar
                        </button>
                        <button
                          type="button"
                          onClick={() => void reviewCommentReport(report.id, false)}
                          className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900"
                        >
                          Abaikan
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'audit' && (
            <div className="space-y-6">
              {usage && (
                <div className="rounded-[28px] bg-white p-6">
                  <h2 className="text-lg font-bold text-navy-900">
                    Kapasitas konsultasi {usage.month}
                  </h2>
                  <p className="mt-2 text-3xl font-bold text-teal-800">
                    {usage.reserved_sessions} / {usage.booking_limit} sesi
                  </p>
                  <p className="mt-2 text-sm text-text-muted">
                    Perkiraan {usage.estimated_reserved_participant_minutes} menit peserta dipesan.
                    Cocokkan pemakaian aktual di dashboard Daily.
                  </p>
                </div>
              )}

              <section className="rounded-[28px] bg-white p-6">
                <h2 className="text-xl font-bold text-navy-900">Log audit moderasi (25 terbaru)</h2>
                <div className="mt-4 space-y-2">
                  {auditLogs.length === 0 && (
                    <p className="text-sm text-text-muted">Belum ada catatan audit.</p>
                  )}
                  {auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-100 p-3 text-xs"
                    >
                      <div>
                        <span className="font-bold text-navy-900">{log.actor_name || 'Admin'}</span>{' '}
                        · <span className="font-semibold text-sky-700">{log.action}</span>
                        {log.detail ? ` — ${log.detail}` : ''}
                      </div>
                      <span className="text-text-muted">{formatTime(log.created_at)}</span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}
        </>
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { communityJson, communityRequest, type CommunityMember } from '@/data/community/community-api';

type Application = CommunityMember & { license_reference: string; verification_note: string };
type Report = { id: string; post_id: string; reason: string; post_caption?: string; post_image_url?: string; created_at: string };
type Usage = { month: string; reserved_sessions: number; estimated_reserved_participant_minutes: number; booking_limit: number; remaining_booking_slots: number };

export function AdminDashboard() {
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [applications, setApplications] = useState<Application[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [usage, setUsage] = useState<Usage | null>(null);
  const [message, setMessage] = useState('');
  const load = useCallback(async () => {
    try {
      const profile = await communityRequest<CommunityMember>('/me'); setMe(profile);
      if (profile.role !== 'admin') return;
      const [apps, incoming, currentUsage] = await Promise.all([
        communityRequest<Application[]>('/admin/applications'), communityRequest<Report[]>('/admin/reports'), communityRequest<Usage>('/admin/usage'),
      ]);
      setApplications(apps); setReports(incoming); setUsage(currentUsage);
    } catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Dashboard admin belum tersedia.'); }
  }, []);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);

  async function reviewDoctor(id: string, approved: boolean) {
    const note = window.prompt(approved ? 'Catatan verifikasi (opsional):' : 'Alasan penolakan:') ?? '';
    if (!approved && note.trim().length < 5) { setMessage('Sertakan alasan penolakan minimal 5 karakter.'); return; }
    try { await communityRequest(`/admin/applications/${id}/review`, communityJson('POST', { approved, note })); await load(); setMessage('Keputusan tersimpan.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Verifikasi gagal.'); }
  }

  async function reviewReport(id: string, hide: boolean) {
    try { await communityRequest(`/admin/reports/${id}/review`, communityJson('POST', { hide })); await load(); setMessage('Laporan ditangani.'); }
    catch (cause) { setMessage(cause instanceof Error ? cause.message : 'Laporan gagal diproses.'); }
  }

  return <div className="mx-auto max-w-6xl space-y-7 pb-16"><div className="rounded-[32px] bg-navy-900 p-8 text-white"><p className="text-sm font-semibold text-sky-200">Pengelolaan BantuSehat</p><h1 className="mt-2 text-3xl font-bold tracking-tight">Dashboard admin</h1><p className="mt-2 text-sm text-sky-100">Verifikasi dokter dan moderasi komunitas dalam satu ruang kerja.</p></div>{message && <p role="status" className="rounded-2xl bg-white p-4 text-sm text-navy-900">{message}</p>}{me?.role === 'admin' && usage && <div className="rounded-[28px] bg-white p-6"><h2 className="text-lg font-bold text-navy-900">Kapasitas konsultasi {usage.month}</h2><p className="mt-2 text-3xl font-bold text-teal-800">{usage.reserved_sessions} / {usage.booking_limit} sesi</p><p className="mt-2 text-sm text-text-muted">Perkiraan {usage.estimated_reserved_participant_minutes} menit peserta dipesan. Cocokkan pemakaian aktual di dashboard Daily.</p></div>}{me?.role !== 'admin' ? <div className="rounded-2xl bg-white p-6 text-text-body">Akses hanya untuk admin BantuSehat yang ditetapkan pada server.</div> : <div className="grid gap-6 lg:grid-cols-2"><section className="rounded-[28px] bg-white p-6"><h2 className="text-xl font-bold text-navy-900">Pengajuan dokter <span className="text-sky-700">{applications.length}</span></h2><div className="mt-5 space-y-4">{applications.length === 0 && <p className="text-sm text-text-muted">Tidak ada pengajuan menunggu.</p>}{applications.map((app) => <article key={app.user_id} className="rounded-2xl border border-sky-100 p-4"><h3 className="font-bold text-navy-900">{app.display_name}</h3><p className="mt-1 text-sm text-text-body">{app.specialty} · Referensi izin: {app.license_reference}</p><a href={`/api/healty/community/admin/applications/${app.user_id}/proof`} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-sm font-bold text-sky-700 underline">Lihat bukti privat</a><p className="mt-2 text-xs text-text-muted">Periksa identitas dan kewenangan melalui proses admin sebelum menyetujui.</p><div className="mt-4 flex gap-2"><button onClick={() => void reviewDoctor(app.user_id, true)} className="rounded-full bg-teal-700 px-4 py-2 text-xs font-bold text-white">Setujui</button><button onClick={() => void reviewDoctor(app.user_id, false)} className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700">Tolak</button></div></article>)}</div></section><section className="rounded-[28px] bg-white p-6"><h2 className="text-xl font-bold text-navy-900">Laporan komunitas <span className="text-sky-700">{reports.length}</span></h2><div className="mt-5 space-y-4">{reports.length === 0 && <p className="text-sm text-text-muted">Belum ada laporan terbuka.</p>}{reports.map((report) => <article key={report.id} className="rounded-2xl border border-sky-100 p-4"><p className="text-sm font-semibold text-navy-900">{report.reason}</p><p className="mt-2 whitespace-pre-wrap rounded-xl bg-sky-50 p-3 text-sm text-text-body">{report.post_caption ?? 'Posting tidak tersedia'}</p>{report.post_image_url && <a href={report.post_image_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-block text-xs font-bold text-sky-700 underline">Lihat foto posting</a>}<div className="mt-4 flex gap-2"><button onClick={() => void reviewReport(report.id, true)} className="rounded-full bg-rose-700 px-4 py-2 text-xs font-bold text-white">Sembunyikan</button><button onClick={() => void reviewReport(report.id, false)} className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900">Abaikan</button></div></article>)}</div></section></div>}</div>;
}

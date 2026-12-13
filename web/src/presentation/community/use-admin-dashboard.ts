'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { countApplicationsByStatus, filterDoctorApplications } from '@/domain/community/doctor-application-view';
import {
  communityJson,
  communityRequest,
  type AdminApplication,
  type AdminAuditLog,
  type AdminCommentReport,
  type AdminReport,
  type AdminUsage,
  type CommunityMember,
} from '@/composition/community';

export type AdminTab = 'applications' | 'doctors' | 'reports' | 'audit';

export function useAdminDashboard() {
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

  return {
    me, loading, activeTab, setActiveTab, appFilter, setAppFilter, applications, doctors, reports, commentReports,
    usage, auditLogs, notes, setNotes, doctorQuery, setDoctorQuery, message, filteredApps, pendingCount, openReportCount,
    reviewDoctor, toggleDoctorSuspension, reviewPostReport, reviewCommentReport,
  };
}

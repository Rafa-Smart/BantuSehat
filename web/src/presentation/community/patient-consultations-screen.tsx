'use client';
import { WorkspacePageHeader, workspacePrimaryAction } from '../workspace/workspace-page-header';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRightIcon, LocalHospitalIcon } from '@/presentation/components/icons';
import { PatientDoctorFinder } from './patient-doctor-finder';
import { AppointmentCard } from './patient-appointment-card';
import { setConsultationNoteSaved } from './consultation-note-actions';
import {
  communityJson,
  communityRequest,
  getAppointmentTimeState,
  type Appointment,
} from '@/composition/community';

type ConsultationTab = 'active' | 'history' | 'saved';

export function PatientConsultationsScreen() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tab, setTab] = useState<ConsultationTab>('active');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const refreshes = useRef({ latest: 0 });

  const load = useCallback(async (background = false) => {
    const refresh = ++refreshes.current.latest;
    if (!background) setLoading(true);
    try {
      const list = await communityRequest<Appointment[]>('/appointments');
      if (refresh === refreshes.current.latest) setAppointments(list);
    } catch (cause) {
      if (!background && refresh === refreshes.current.latest) {
        setMessage(cause instanceof Error ? cause.message : 'Daftar konsultasi gagal dimuat.');
      }
    } finally {
      if (refresh === refreshes.current.latest) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const lifecycle = refreshes.current;
    const initialLoad = window.setTimeout(() => { void load(); }, 0);
    return () => {
      lifecycle.latest++;
      window.clearTimeout(initialLoad);
    };
  }, [load]);

  const hasActiveAppointments = appointments.some((item) => item.status === 'requested' || item.status === 'confirmed');
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    const timer = hasActiveAppointments ? window.setInterval(refresh, 10000) : undefined;
    window.addEventListener('focus', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [hasActiveAppointments, load]);

  useEffect(() => {
    if (!appointments.some((item) => item.status === 'confirmed' && item.doctor_slots?.starts_at)) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [appointments]);

  const cancelAppointment = async (id: string) => {
    if (!window.confirm('Batalkan janji konsultasi ini?')) return;
    setMessage('');
    try {
      await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action: 'cancel' }));
      await load();
      setMessage('Janji konsultasi dibatalkan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Janji gagal dibatalkan.');
    }
  };

  const activeItems = useMemo(() => appointments.filter((a) => a.status === 'requested' || a.status === 'confirmed'), [appointments]);
  const historyItems = useMemo(() => appointments.filter((a) => !['requested', 'confirmed'].includes(a.status)), [appointments]);
  const savedItems = useMemo(() => appointments.filter((a) => a.patient_note_saved_at && a.doctor_note), [appointments]);
  const visible = tab === 'active' ? activeItems : tab === 'history' ? historyItems : savedItems;

  const toggleSaved = async (id: string, saved: boolean) => {
    setMessage('');
    try {
      const updated = await setConsultationNoteSaved(id, saved);
      setAppointments((prev) => prev.map((a) => (a.id === id ? { ...a, patient_note_saved_at: updated.patient_note_saved_at ?? null } : a)));
      setMessage(saved ? 'Hasil konsultasi disimpan di tab Hasil Tersimpan.' : 'Hasil konsultasi dilepas dari simpanan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Hasil konsultasi gagal disimpan.');
    }
  };

  return (
    <div className="w-full space-y-5 sm:space-y-6">
      <WorkspacePageHeader
        title="Konsultasi Saya"
        description="Pantau janji, masuk ke ruang video saat sesi dibuka, dan lihat catatan dokter."
        actions={
          <Link href="/komunitas" className={workspacePrimaryAction}>
            Cari Dokter &amp; Jadwal <ArrowRightIcon size={16} />
          </Link>
        }
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5 sm:space-y-6">
        {message && <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">{message}</p>}

        <div role="tablist" aria-label="Jenis janji konsultasi" className="grid grid-cols-3 gap-1 rounded-2xl bg-white/85 p-1.5 ring-1 ring-sky-100 sm:inline-grid">
          {(['active', 'history', 'saved'] as const).map((key) => (
            <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} className={`min-h-11 rounded-xl px-3 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 sm:px-5 ${tab === key ? 'bg-navy-900 text-white shadow-sm' : 'text-text-muted hover:bg-sky-50 hover:text-navy-900'}`}>
              {key === 'active' ? `Janji Aktif (${activeItems.length})` : key === 'history' ? `Riwayat (${historyItems.length})` : `Hasil Tersimpan (${savedItems.length})`}
            </button>
          ))}
        </div>

        {loading ? (
          <LoadingSkeleton variant="cards" label="Memuat daftar konsultasi" />
        ) : visible.length === 0 ? (
          <div className="rounded-[28px] bg-white/90 px-5 py-10 text-center ring-1 ring-sky-100 sm:px-8">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-sky-50 text-sky-700"><LocalHospitalIcon size={26} /></span>
            <h2 className="mt-4 text-base font-bold text-navy-900">{tab === 'active' ? 'Belum ada janji aktif' : tab === 'history' ? 'Belum ada riwayat konsultasi' : 'Belum ada hasil tersimpan'}</h2>
            <p className="mx-auto mt-1 max-w-sm text-sm leading-relaxed text-text-muted">{tab === 'active' ? 'Temukan dokter dan pilih jadwal yang sesuai untuk memulai konsultasi.' : tab === 'history' ? 'Konsultasi yang selesai akan muncul di sini.' : 'Saat dokter membagikan catatan, tekan “Simpan hasil konsultasi” agar bisa dibaca lagi di sini.'}</p>
            {tab === 'active' && <Link href="/komunitas" className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-navy-900 px-5 py-2.5 text-xs font-bold text-white hover:bg-navy-800">Pilih Dokter di Komunitas</Link>}
          </div>
        ) : (
          <div className="grid items-start gap-4 2xl:grid-cols-2">
            {visible.map((item) => <AppointmentCard key={item.id} item={item} nowMs={nowMs} onCancel={(id) => void cancelAppointment(id)} onToggleSaved={toggleSaved} />)}
          </div>
        )}
        </div>
        <PatientDoctorFinder />
      </div>
    </div>
  );
}

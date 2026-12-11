'use client';
import { LoadingSkeleton } from '@/presentation/components/loading-skeleton';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  communityJson,
  communityRequest,
  formatAppointmentStatus,
  formatCountdown,
  getAppointmentTimeState,
  type Appointment,
} from '@/data/community/community-api';

type ConsultationTab = 'active' | 'history';

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function PatientConsultationsScreen() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [tab, setTab] = useState<ConsultationTab>('active');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await communityRequest<Appointment[]>('/appointments');
      setAppointments(list);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Daftar konsultasi gagal dimuat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const initialLoad = window.setTimeout(() => { void load(); }, 0);
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => { window.clearTimeout(initialLoad); window.clearInterval(timer); };
  }, [load]);

  async function cancelAppointment(id: string) {
    if (!window.confirm('Batalkan janji konsultasi ini?')) return;
    setMessage('');
    try {
      await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action: 'cancel' }));
      await load();
      setMessage('Janji konsultasi dibatalkan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Janji gagal dibatalkan.');
    }
  }

  const activeItems = useMemo(
    () => appointments.filter((a) => a.status === 'requested' || a.status === 'confirmed'),
    [appointments],
  );
  const historyItems = useMemo(
    () => appointments.filter((a) => !['requested', 'confirmed'].includes(a.status)),
    [appointments],
  );
  const visible = tab === 'active' ? activeItems : historyItems;

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <div className="rounded-[28px] bg-navy-900 p-7 text-white sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm font-bold text-sky-200">Layanan telekonsultasi</p>
            <h1 className="mt-1 text-3xl font-bold tracking-tight">Konsultasi Saya</h1>
            <p className="mt-2 max-w-xl text-sm text-sky-100">
              Pantau jadwal konsultasi, masuk ke ruang video 5 menit sebelum sesi dimulai, dan baca ringkasan dokter.
            </p>
          </div>
          <Link
            href="/komunitas"
            className="rounded-full bg-white px-5 py-2.5 text-xs font-bold text-navy-900 hover:bg-sky-50"
          >
            Cari Dokter &amp; Jadwal
          </Link>
        </div>
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      <div className="flex gap-2 rounded-full bg-white p-1.5 shadow-sm ring-1 ring-sky-100 w-fit">
        {(
          [
            ['active', `Janji Aktif (${activeItems.length})`],
            ['history', `Riwayat (${historyItems.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`rounded-full px-4 py-2 text-xs font-bold ${
              tab === key ? 'bg-navy-900 text-white' : 'text-text-muted hover:text-navy-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <LoadingSkeleton variant="cards" label="Memuat daftar konsultasi" />
      ) : visible.length === 0 ? (
        <div className="rounded-[28px] border border-sky-100 bg-white p-8 text-center">
          <p className="text-sm text-text-body">
            {tab === 'active' ? 'Belum ada janji konsultasi aktif.' : 'Belum ada riwayat konsultasi.'}
          </p>
          {tab === 'active' && (
            <Link
              href="/komunitas"
              className="mt-4 inline-flex rounded-full bg-navy-900 px-5 py-2.5 text-xs font-bold text-white"
            >
              Pilih Dokter di Komunitas
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((item) => {
            const timing = getAppointmentTimeState(
              item.doctor_slots?.starts_at,
              item.doctor_slots?.ends_at,
              nowMs,
            );
            const canJoin = item.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live');
            const canCancel =
              (item.status === 'requested' || item.status === 'confirmed') && timing.state === 'upcoming';

            return (
              <article key={item.id} className="rounded-[24px] border border-sky-100 bg-white p-6 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-navy-900">
                      {item.doctor_name || 'Dokter Terverifikasi'}
                    </h2>
                    <p className="text-xs font-medium text-text-muted">
                      {item.doctor_specialty || 'Dokter'} •{' '}
                      {item.doctor_slots?.starts_at
                        ? formatDateTime(item.doctor_slots.starts_at)
                        : 'Jadwal konsultasi'}
                    </p>
                  </div>
                  <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-800">
                    {formatAppointmentStatus(item.status)}
                  </span>
                </div>

                {item.note && (
                  <p className="mt-3 rounded-xl bg-sky-50/70 px-3.5 py-2.5 text-sm text-text-body">
                    <span className="font-semibold text-navy-900">Keluhan Anda:</span> {item.note}
                  </p>
                )}

                {item.doctor_note && (
                  <div className="mt-3 rounded-xl border border-teal-100 bg-teal-50/60 px-4 py-3 text-sm text-teal-950">
                    <p className="text-xs font-bold uppercase tracking-wide text-teal-800">
                      Catatan Klinis Dokter
                    </p>
                    <p className="mt-1 whitespace-pre-wrap leading-relaxed">{item.doctor_note}</p>
                  </div>
                )}

                {item.status === 'confirmed' && (
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    {canJoin ? (
                      <Link
                        href={`/app/konsultasi/${item.id}`}
                        className="rounded-full bg-teal-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-800"
                      >
                        Masuk ruang video
                      </Link>
                    ) : timing.state === 'upcoming' ? (
                      <>
                        <Link
                          href={`/app/konsultasi/${item.id}`}
                          className="rounded-full border border-sky-200 px-4 py-2 text-xs font-bold text-navy-900 hover:bg-sky-50"
                        >
                          Buka ruang tunggu (buka dalam {formatCountdown(timing.msUntilOpen)})
                        </Link>
                      </>
                    ) : (
                      <span className="text-xs font-semibold text-rose-700">
                        Waktu sesi telah berakhir.
                      </span>
                    )}
                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => void cancelAppointment(item.id)}
                        className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
                      >
                        Batalkan janji
                      </button>
                    )}
                  </div>
                )}

                {item.status === 'requested' && canCancel && (
                  <div className="mt-4">
                    <button
                      type="button"
                      onClick={() => void cancelAppointment(item.id)}
                      className="rounded-full border border-rose-200 px-4 py-2 text-xs font-bold text-rose-700"
                    >
                      Batalkan permintaan
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

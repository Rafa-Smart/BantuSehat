'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { SessionSoapPanel } from './session-soap-panel';
import {
  communityJson,
  communityRequest,
  formatAppointmentStatus,
  formatCountdown,
  getAppointmentTimeState,
  getCommunityAppointment,
  type Appointment,
  type CommunityMember,
  type JoinCredentials,
} from '@/data/community/community-api';

const formatDateTime = (value: string) =>
  new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value));

export function VideoCallScreen({ appointmentId }: { appointmentId: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  const [joining, setJoining] = useState(false);
  const [active, setActive] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [startsAt, setStartsAt] = useState<string | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [me, setMe] = useState<CommunityMember | null>(null);
  const [completing, setCompleting] = useState(false);
  const [doctorNote, setDoctorNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [remoteOnline, setRemoteOnline] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const callRef = useRef<import('@daily-co/daily-js').DailyCall | null>(null);
  const remoteJoinedOnceRef = useRef(false);

  const leave = useCallback(async (reason?: string) => {
    const call = callRef.current;
    callRef.current = null;
    try {
      await call?.leave();
    } catch {
      // Abaikan error saat membersihkan sesi yang sudah tertutup.
    }
    try {
      await call?.destroy();
    } catch {
      // Abaikan error destroy.
    }
    setActive(false);
    setRemoteOnline(false);
    if (reason) setMessage(reason);
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.allSettled([
      getCommunityAppointment(appointmentId),
      communityRequest<CommunityMember>('/me'),
    ]).then(([apptRes, meRes]) => {
      if (cancelled) return;
      if (apptRes.status === 'fulfilled') {
        setAppointment(apptRes.value);
        setDoctorNote(apptRes.value.doctor_note ?? '');
        if (apptRes.value.doctor_slots?.starts_at) setStartsAt(apptRes.value.doctor_slots.starts_at);
        if (apptRes.value.doctor_slots?.ends_at) setExpiresAt(apptRes.value.doctor_slots.ends_at);
      } else {
        setMessage(apptRes.reason instanceof Error ? apptRes.reason.message : 'Detail konsultasi tidak dapat dimuat.');
      }
      if (meRes.status === 'fulfilled') setMe(meRes.value);
    });
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      void callRef.current?.destroy();
      callRef.current = null;
    };
  }, [appointmentId]);

  // Proteksi hemat kuota/menit Daily.co: jika lawan bicara tidak pernah hadir hingga
  // 5 menit setelah jadwal dimulai (starts_at + 5m), akhiri sesi otomatis.
  useEffect(() => {
    if (!active || !startsAt || remoteJoinedOnceRef.current) return;
    const noShowDeadlineMs = new Date(startsAt).getTime() + 5 * 60 * 1000;
    if (nowMs >= noShowDeadlineMs) {
      const timer = window.setTimeout(() => {
        void leave('Lawan bicara belum bergabung hingga 5 menit setelah jadwal dimulai. Panggilan diakhiri otomatis untuk menghemat kuota sesi.');
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [active, startsAt, nowMs, leave]);

  async function join() {
    if (joining || active || !container.current) return;
    setJoining(true);
    setMessage('');
    remoteJoinedOnceRef.current = false;
    setRemoteOnline(false);
    try {
      const credentials = await communityRequest<JoinCredentials>(
        `/appointments/${appointmentId}/join`,
        { method: 'POST' },
      );
      if (credentials.starts_at) setStartsAt(credentials.starts_at);
      setExpiresAt(credentials.expires_at);
      const Daily = (await import('@daily-co/daily-js')).default;
      const call = Daily.createFrame(container.current, {
        showLeaveButton: true,
        showFullscreenButton: true,
        iframeStyle: {
          width: '100%',
          height: '100%',
          border: '0',
          borderRadius: '20px',
        },
      });
      callRef.current = call;
      call.on('participant-joined', (event) => {
        if (event && 'participant' in event && event.participant && !event.participant.local) {
          remoteJoinedOnceRef.current = true;
          setRemoteOnline(true);
        }
      });
      call.on('participant-left', () => {
        const counts = call.participantCounts();
        const remoteCount = Math.max(0, (counts?.present ?? 1) - 1);
        setRemoteOnline(remoteCount > 0);
        if (remoteCount === 0 && remoteJoinedOnceRef.current) {
          setMessage('Lawan bicara meninggalkan ruang video. Klik "Akhiri panggilan" jika sesi sudah selesai.');
        }
      });
      call.on('left-meeting', () => {
        setActive(false);
        setRemoteOnline(false);
        setMessage((prev) => prev || 'Panggilan selesai.');
        if (callRef.current === call) {
          callRef.current = null;
          void call.destroy();
        }
      });
      call.on('camera-error', () => {
        setMessage(
          'Kamera atau mikrofon belum diizinkan browser. Aktifkan izin kamera & mikrofon di bilah alamat lalu coba masuk lagi.',
        );
      });
      call.on('error', (event) => {
        const detail =
          event && typeof event === 'object' && 'errorMsg' in event && typeof event.errorMsg === 'string'
            ? event.errorMsg
            : 'Terjadi gangguan koneksi video.';
        setMessage(detail);
      });
      await call.join({ url: credentials.room_url, token: credentials.token });
      const counts = call.participantCounts();
      if ((counts?.present ?? 1) > 1) {
        remoteJoinedOnceRef.current = true;
        setRemoteOnline(true);
      }
      setActive(true);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Ruang video belum dapat dibuka.');
      await callRef.current?.destroy();
      callRef.current = null;
    } finally {
      setJoining(false);
    }
  }

  async function saveDoctorNote() {
    if (savingNote) return;
    setSavingNote(true);
    setMessage('');
    try {
      const updated = await communityRequest<Appointment>(
        `/appointments/${appointmentId}/note`,
        communityJson('PATCH', { doctor_note: doctorNote }),
      );
      setAppointment((prev) => (prev ? { ...prev, doctor_note: updated.doctor_note } : prev));
      setMessage('Catatan klinis tersimpan.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Catatan klinis gagal disimpan.');
    } finally {
      setSavingNote(false);
    }
  }

  async function markCompleted() {
    if (completing) return;
    if (!window.confirm('Tandai konsultasi ini selesai? Ruang video akan ditutup.')) return;
    setCompleting(true);
    try {
      const updated = await communityRequest<Appointment>(
        `/appointments/${appointmentId}/action`,
        communityJson('POST', { action: 'complete' }),
      );
      if (active) await leave();
      setAppointment((prev) => (prev ? { ...prev, status: updated.status } : prev));
      setMessage('Konsultasi ditandai selesai.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Gagal menandai konsultasi selesai.');
    } finally {
      setCompleting(false);
    }
  }

  const isDoctorOwner = Boolean(me && appointment && me.user_id === appointment.doctor_id);
  const backHref = isDoctorOwner || me?.role === 'doctor' ? '/app/dokter' : '/app/konsultasi';
  const backLabel = isDoctorOwner || me?.role === 'doctor' ? 'Kembali ke Dashboard Dokter' : 'Kembali ke Konsultasi';
  const peerLabel = appointment
    ? isDoctorOwner
      ? `Pasien: ${appointment.patient_name || 'Pasien BantuSehat'}`
      : `Dokter: ${appointment.doctor_name || 'Dokter Terverifikasi'}`
    : null;
  const timing = getAppointmentTimeState(
    startsAt ?? appointment?.doctor_slots?.starts_at,
    expiresAt ?? appointment?.doctor_slots?.ends_at,
    nowMs,
  );
  const canJoinNow =
    !appointment ||
    (appointment.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live'));
  const canComplete =
    isDoctorOwner && appointment?.status === 'confirmed' && (timing.state === 'ready' || timing.state === 'live' || timing.state === 'ended');

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-14">
      <div className="rounded-[28px] bg-navy-900 p-7 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-sky-200">Konsultasi privat</p>
          <Link href={backHref} className="text-xs font-bold text-sky-200 underline hover:text-white">
            {backLabel}
          </Link>
        </div>
        <h1 className="mt-2 text-3xl font-bold">Ruang video dokter</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">
          Ruang dibuka lima menit sebelum jadwal yang sudah dikonfirmasi dan berakhir sesuai slot 20 menit.
          Jika lawan bicara belum hadir 5 menit setelah jadwal mulai, sesi ditutup otomatis agar kuota tetap hemat.
        </p>
        {appointment && (
          <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold text-sky-100">
            {peerLabel && <span className="rounded-full bg-white/10 px-3 py-1">{peerLabel}</span>}
            {appointment.doctor_slots?.starts_at && (
              <span className="rounded-full bg-white/10 px-3 py-1">
                Jadwal: {formatDateTime(appointment.doctor_slots.starts_at)}
              </span>
            )}
            <span className="rounded-full bg-white/10 px-3 py-1">
              Status: {formatAppointmentStatus(appointment.status)}
            </span>
            {active && timing.msUntilEnd > 0 && (
              <span className="rounded-full bg-teal-500/20 px-3 py-1 text-teal-100">
                Sisa waktu: {formatCountdown(timing.msUntilEnd)}
              </span>
            )}
            {active && (
              <span className="rounded-full bg-white/10 px-3 py-1">
                {remoteOnline ? 'Lawan bicara terhubung' : 'Menunggu lawan bicara…'}
              </span>
            )}
          </div>
        )}
      </div>

      <SessionSoapPanel appointmentId={appointmentId} isDoctor={isDoctorOwner} active={active && appointment?.status === 'confirmed' && timing.msUntilEnd > 0} />

      <div className="relative h-[460px] w-full overflow-hidden rounded-[28px] bg-navy-950 sm:h-[600px]">
        <div ref={container} className="h-full w-full" aria-label="Ruang video konsultasi" />
        {!active && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
            <div className="max-w-md rounded-3xl border border-white/10 bg-navy-900/90 p-6 text-white shadow-xl">
              <p className="text-xs font-bold uppercase tracking-wider text-sky-300">Pre-call Lobby</p>
              {appointment?.status === 'requested' ? (
                <p className="mt-2 text-sm text-sky-100">
                  Janji ini masih menunggu konfirmasi dokter (maksimal 5 menit sebelum jadwal).
                </p>
              ) : appointment && appointment.status !== 'confirmed' ? (
                <p className="mt-2 text-sm text-sky-100">
                  Sesi berstatus {formatAppointmentStatus(appointment.status)}. Ruang video tidak lagi aktif.
                </p>
              ) : timing.state === 'upcoming' ? (
                <>
                  <p className="mt-2 text-sm text-sky-100">Ruang video akan terbuka dalam</p>
                  <p className="mt-2 font-mono text-3xl font-extrabold text-white">
                    {formatCountdown(timing.msUntilOpen)}
                  </p>
                  <p className="mt-2 text-xs text-sky-200">
                    Tombol masuk otomatis aktif 5 menit sebelum jadwal dimulai.
                  </p>
                </>
              ) : timing.state === 'ended' ? (
                <p className="mt-2 text-sm text-rose-200">
                  Waktu konsultasi 20 menit untuk jadwal ini sudah berakhir.
                </p>
              ) : (
                <p className="mt-2 text-sm text-sky-100">
                  Ruang video siap. Pastikan kamera dan mikrofon Anda aktif, lalu klik &ldquo;Masuk konsultasi&rdquo;.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void join()}
          disabled={joining || active || !canJoinNow}
          className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50"
        >
          {joining ? 'Membuka ruang…' : active ? 'Sedang terhubung' : 'Masuk konsultasi'}
        </button>
        {active && (
          <button
            type="button"
            onClick={() => void leave()}
            className="rounded-full border border-rose-200 bg-white px-6 py-3 text-sm font-bold text-rose-700"
          >
            Akhiri panggilan
          </button>
        )}
        {canComplete && (
          <button
            type="button"
            disabled={completing}
            onClick={() => void markCompleted()}
            className="rounded-full border border-teal-200 bg-teal-50 px-5 py-3 text-sm font-bold text-teal-900 disabled:opacity-50"
          >
            {completing ? 'Menyimpan…' : 'Tandai Konsultasi Selesai'}
          </button>
        )}
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}

      {appointment && (isDoctorOwner || appointment.note || appointment.doctor_note) && (
        <div className="grid gap-4 md:grid-cols-2">
          {appointment.note && (
            <section className="rounded-[24px] border border-sky-100 bg-white p-5">
              <h2 className="text-sm font-bold text-navy-900">
                {isDoctorOwner ? 'Keluhan Pasien' : 'Keluhan Anda'}
              </h2>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-text-body">
                {appointment.note}
              </p>
            </section>
          )}
          {isDoctorOwner ? (
            <section className="rounded-[24px] border border-sky-100 bg-white p-5">
              <h2 className="text-sm font-bold text-navy-900">Catatan Klinis Dokter</h2>
              <textarea
                rows={3}
                maxLength={5000}
                value={doctorNote}
                onChange={(event) => setDoctorNote(event.target.value)}
                placeholder="Catat ringkasan anamnesis, edukasi, atau tindak lanjut pasien…"
                className="mt-2 w-full rounded-xl border border-sky-200 bg-sky-50/40 p-3 text-sm text-navy-900 outline-none focus:border-sky-500"
              />
              <button
                type="button"
                disabled={savingNote}
                onClick={() => void saveDoctorNote()}
                className="mt-3 rounded-full bg-navy-900 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                {savingNote ? 'Menyimpan…' : 'Simpan Catatan Klinis'}
              </button>
            </section>
          ) : (
            appointment.doctor_note && (
              <section className="rounded-[24px] border border-teal-100 bg-teal-50/60 p-5">
                <h2 className="text-sm font-bold text-teal-900">Catatan Klinis Dokter</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-teal-950">
                  {appointment.doctor_note}
                </p>
              </section>
            )
          )}
        </div>
      )}
    </div>
  );
}

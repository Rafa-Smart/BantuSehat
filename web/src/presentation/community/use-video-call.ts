'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DailyCall } from '@daily-co/daily-js';
import {
  communityRequest,
  getCommunityAppointment,
  type Appointment,
  type CommunityMember,
} from '@/composition/community';
import { noShowDeadlineMs } from '@/domain/community/video-call-view';

export async function destroyCall(call: DailyCall | null) {
  try {
    await call?.destroy();
  } catch {
    // The SDK can reject when the frame has already been destroyed.
  }
}

export function useVideoCall(appointmentId: string) {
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
  const [shareNote, setShareNote] = useState(false);
  const [savingNote, setSavingNote] = useState(false);
  const [remoteOnline, setRemoteOnline] = useState(false);
  /** Apakah mikrofon lawan bicara sedang mengirim suara (null = belum diketahui). */
  const [peerMicOn, setPeerMicOn] = useState<boolean | null>(null);
  /** Status mikrofon kita sendiri: on = mengirim suara, off = dimatikan, blocked = ditolak browser. */
  const [selfMic, setSelfMic] = useState<'on' | 'off' | 'blocked' | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const callRef = useRef<DailyCall | null>(null);
  const attempts = useRef({ sequence: 0, busy: false });
  const [detailError, setDetailError] = useState('');
  const [detailRevision, setDetailRevision] = useState(0);
  const clockOffset = useRef(0);
  const remoteJoinedOnceRef = useRef(false);
  const joinedAtMsRef = useRef<number | null>(null);

  const leave = useCallback(async (reason?: string) => {
    const attempt = ++attempts.current.sequence;
    attempts.current.busy = true;
    const call = callRef.current;
    callRef.current = null;
    try {
      if (call?.meetingState() === 'joined-meeting') await call.leave();
    } catch {
      // Abaikan error saat membersihkan sesi yang sudah tertutup.
    }
    await destroyCall(call);
    if (attempts.current.sequence !== attempt) return;
    attempts.current.busy = false;
    setJoining(false);
    setActive(false);
    setRemoteOnline(false);
    setPeerMicOn(null);
    setSelfMic(null);
    if (reason) setMessage(reason);
  }, []);

  useEffect(() => {
    const lifecycle = attempts.current;
    return () => {
      lifecycle.sequence++;
      lifecycle.busy = false;
      const call = callRef.current;
      callRef.current = null;
      void destroyCall(call);
    };
  }, [appointmentId]);

  useEffect(() => {
    let cancelled = false;
    let loading = false;
    let loaded = false;
    let lastStatus: Appointment['status'] | undefined;

    const load = async () => {
      if (loading) return;
      loading = true;
      try {
        const detail = await getCommunityAppointment(appointmentId);
        if (cancelled) return;
        setDetailError('');
        if (!loaded) {
          setDoctorNote(detail.doctor_note ?? '');
          setShareNote(Boolean(detail.doctor_note_shared));
        }
        const serverNow = Date.parse(detail.server_now ?? '');
        if (Number.isFinite(serverNow)) clockOffset.current = serverNow - Date.now();
        setNowMs(Date.now() + clockOffset.current);
        setAppointment(detail);
        if (lastStatus === 'confirmed' && detail.status !== 'confirmed' && (callRef.current || attempts.current.busy)) {
          void leave('Janji konsultasi sudah ditutup.');
        }
        lastStatus = detail.status;
        loaded = true;
      } catch (cause) {
        if (!cancelled && !loaded) {
          setDetailError(cause instanceof Error ? cause.message : 'Detail konsultasi tidak dapat dimuat.');
        }
      } finally {
        loading = false;
      }
    };

    void load();
    const refresh = window.setInterval(() => {
      if (lastStatus === 'confirmed' || lastStatus === 'requested' || !loaded) void load();
    }, 8000);
    const clock = window.setInterval(() => setNowMs(Date.now() + clockOffset.current), 1000);
    return () => {
      cancelled = true;
      window.clearInterval(refresh);
      window.clearInterval(clock);
    };
  }, [appointmentId, detailRevision, leave]);

  useEffect(() => {
    let cancelled = false;
    void communityRequest<CommunityMember>('/me').then((member) => {
      if (!cancelled) setMe(member);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [appointmentId]);

  useEffect(() => {
    joinedAtMsRef.current = active ? Date.now() : null;
  }, [active]);

  // Proteksi hemat kuota/menit Daily.co: jika lawan bicara tidak hadir hingga 5 menit setelah
  // yang lebih akhir antara jadwal mulai dan waktu kita bergabung, akhiri sesi otomatis.
  useEffect(() => {
    const joinedAtMs = joinedAtMsRef.current;
    const scheduledStart = startsAt ?? appointment?.doctor_slots?.starts_at;
    if (!active || !scheduledStart || joinedAtMs === null || remoteJoinedOnceRef.current) return;
    if (nowMs >= noShowDeadlineMs(new Date(scheduledStart).getTime(), joinedAtMs + clockOffset.current)) {
      const timer = window.setTimeout(() => {
        if (!remoteJoinedOnceRef.current) {
          void leave('Lawan bicara belum bergabung dalam batas waktu tunggu. Anda bisa masuk kembali selama jadwal masih aktif.');
        }
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [active, appointment?.doctor_slots?.starts_at, startsAt, nowMs, leave]);

  const closeAt = expiresAt ?? appointment?.doctor_slots?.ends_at;
  useEffect(() => {
    if (!active || !closeAt || nowMs < Date.parse(closeAt)) return;
    const timer = window.setTimeout(() => void leave('Waktu konsultasi sudah berakhir.'), 0);
    return () => window.clearTimeout(timer);
  }, [active, closeAt, leave, nowMs]);

  return {
    attempts, detailError, retryDetails: () => setDetailRevision((revision) => revision + 1),
    container, callRef, remoteJoinedOnceRef, message, setMessage, joining, setJoining, active, setActive,
    expiresAt, setExpiresAt, startsAt, setStartsAt, appointment, setAppointment, me, completing, setCompleting,
    doctorNote, setDoctorNote, shareNote, setShareNote, savingNote, setSavingNote, remoteOnline, setRemoteOnline, peerMicOn, setPeerMicOn, selfMic, setSelfMic, nowMs, leave,
  };
}

export type VideoCallSession = ReturnType<typeof useVideoCall>;

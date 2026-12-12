'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  communityRequest,
  getCommunityAppointment,
  type Appointment,
  type CommunityMember,
} from '@/composition/community';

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

  return {
    container, callRef, remoteJoinedOnceRef, message, setMessage, joining, setJoining, active, setActive,
    expiresAt, setExpiresAt, startsAt, setStartsAt, appointment, setAppointment, me, completing, setCompleting,
    doctorNote, setDoctorNote, savingNote, setSavingNote, remoteOnline, setRemoteOnline, nowMs, leave,
  };
}

export type VideoCallSession = ReturnType<typeof useVideoCall>;

'use client';

import { useEffect, useRef, useState } from 'react';
import { communityRequest } from '@/data/community/community-api';

type JoinCredentials = { room_url: string; token: string; expires_at: string };

export function VideoCallScreen({ appointmentId }: { appointmentId: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  const [joining, setJoining] = useState(false);
  const [active, setActive] = useState(false);
  const callRef = useRef<import('@daily-co/daily-js').DailyCall | null>(null);

  useEffect(() => () => { void callRef.current?.destroy(); callRef.current = null; }, []);

  async function join() {
    if (joining || active || !container.current) return;
    setJoining(true); setMessage('');
    try {
      const credentials = await communityRequest<JoinCredentials>(`/appointments/${appointmentId}/join`, { method: 'POST' });
      const Daily = (await import('@daily-co/daily-js')).default;
      const call = Daily.createFrame(container.current, {
        showLeaveButton: true,
        iframeStyle: { width: '100%', height: '100%', border: '0', borderRadius: '20px' },
      });
      callRef.current = call;
      call.on('left-meeting', () => {
        setActive(false); setMessage('Panggilan selesai.');
        if (callRef.current === call) {
          callRef.current = null;
          void call.destroy();
        }
      });
      await call.join({ url: credentials.room_url, token: credentials.token });
      setActive(true);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Ruang video belum dapat dibuka.');
      await callRef.current?.destroy(); callRef.current = null;
    } finally { setJoining(false); }
  }

  async function leave() {
    const call = callRef.current;
    callRef.current = null;
    await call?.leave();
    await call?.destroy();
    setActive(false);
  }

  return <div className="mx-auto max-w-5xl space-y-6 pb-14"><div className="rounded-[28px] bg-navy-900 p-7 text-white"><p className="text-sm font-bold text-sky-200">Konsultasi privat</p><h1 className="mt-2 text-3xl font-bold">Ruang video dokter</h1><p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">Ruang dibuka lima menit sebelum jadwal yang sudah dikonfirmasi dan berakhir sesuai slot 20 menit. Izinkan kamera dan mikrofon saat browser meminta akses.</p></div><div ref={container} className="min-h-[340px] overflow-hidden rounded-[28px] bg-navy-950 sm:min-h-[560px]" aria-label="Ruang video konsultasi" /><div className="flex flex-wrap items-center gap-3"><button type="button" onClick={() => void join()} disabled={joining || active} className="rounded-full bg-navy-900 px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{joining ? 'Membuka ruang…' : active ? 'Sedang terhubung' : 'Masuk konsultasi'}</button>{active && <button type="button" onClick={() => void leave()} className="rounded-full border border-rose-200 bg-white px-6 py-3 text-sm font-bold text-rose-700">Akhiri panggilan</button>}</div>{message && <p role="status" className="rounded-2xl bg-white p-4 text-sm text-navy-900">{message}</p>}</div>;
}

'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { communityRequest } from '@/data/community/community-api';

type JoinCredentials = { room_url: string; token: string; expires_at: string };

export function VideoCallScreen({ appointmentId }: { appointmentId: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [message, setMessage] = useState('');
  const [joining, setJoining] = useState(false);
  const [active, setActive] = useState(false);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const callRef = useRef<import('@daily-co/daily-js').DailyCall | null>(null);

  useEffect(() => () => {
    void callRef.current?.destroy();
    callRef.current = null;
  }, []);

  async function join() {
    if (joining || active || !container.current) return;
    setJoining(true);
    setMessage('');
    try {
      const credentials = await communityRequest<JoinCredentials>(
        `/appointments/${appointmentId}/join`,
        { method: 'POST' },
      );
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
      call.on('left-meeting', () => {
        setActive(false);
        setMessage('Panggilan selesai.');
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
      setActive(true);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Ruang video belum dapat dibuka.');
      await callRef.current?.destroy();
      callRef.current = null;
    } finally {
      setJoining(false);
    }
  }

  async function leave() {
    const call = callRef.current;
    callRef.current = null;
    await call?.leave();
    await call?.destroy();
    setActive(false);
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-14">
      <div className="rounded-[28px] bg-navy-900 p-7 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-bold text-sky-200">Konsultasi privat</p>
          <Link href="/komunitas" className="text-xs font-bold text-sky-200 underline hover:text-white">
            Kembali ke Komunitas
          </Link>
        </div>
        <h1 className="mt-2 text-3xl font-bold">Ruang video dokter</h1>
        <p className="mt-3 max-w-xl text-sm leading-relaxed text-sky-100">
          Ruang dibuka lima menit sebelum jadwal yang sudah dikonfirmasi dan berakhir sesuai slot 20 menit.
          Izinkan kamera dan mikrofon saat browser meminta akses.
        </p>
        {expiresAt && (
          <p className="mt-2 text-xs font-semibold text-sky-200">
            Sesi berakhir pada: {new Date(expiresAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
          </p>
        )}
      </div>

      <div
        ref={container}
        className="h-[460px] w-full overflow-hidden rounded-[28px] bg-navy-950 sm:h-[600px]"
        aria-label="Ruang video konsultasi"
      />

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => void join()}
          disabled={joining || active}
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
      </div>

      {message && (
        <p role="status" className="rounded-2xl border border-sky-100 bg-white p-4 text-sm text-navy-900">
          {message}
        </p>
      )}
    </div>
  );
}

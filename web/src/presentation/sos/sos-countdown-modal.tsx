'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getSosConfig, triggerSosAlert } from '@/data/sos/sos-client';
import type { SosTriggerResponse } from '@/domain/entities/emergency-ice';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  SpinnerIcon,
} from '@/presentation/components/icons';

interface SosCountdownModalProps {
  open: boolean;
  triggerSource?: 'manual_sos' | 'crisis_chat';
  initialSeconds?: number;
  customMessage?: string;
  onClose: () => void;
}

export function SosCountdownModal({
  open,
  triggerSource = 'manual_sos',
  initialSeconds = 7,
  customMessage,
  onClose,
}: SosCountdownModalProps) {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SosTriggerResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [includeLocation, setIncludeLocation] = useState(true);
  const dispatchedRef = useRef(false);

  const readGps = (): Promise<{ latitude?: number; longitude?: number; accuracy_meters?: number }> =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve({});
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) =>
          resolve({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
            accuracy_meters: pos.coords.accuracy,
          }),
        () => resolve({}),
        { enableHighAccuracy: true, timeout: 4000, maximumAge: 15000 },
      );
    });

  const dispatchNow = useCallback(async () => {
    if (dispatchedRef.current) return;
    dispatchedRef.current = true;
    setSending(true);
    setError(null);
    try {
      const coords = includeLocation ? await readGps() : {};
      const res = await triggerSosAlert({
        trigger_source: triggerSource,
        custom_message: customMessage,
        ...coords,
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim sinyal darurat SOS.');
    } finally {
      setSending(false);
    }
  }, [customMessage, includeLocation, triggerSource]);

  useEffect(() => {
    if (!open) {
      dispatchedRef.current = false;
      setResult(null);
      setError(null);
      setSending(false);
      return;
    }
    let active = true;
    dispatchedRef.current = false;
    setResult(null);
    setError(null);
    setSending(false);
    setSecondsLeft(Math.max(5, Math.min(10, initialSeconds)));

    void getSosConfig()
      .then((cfg) => {
        if (!active) return;
        setIncludeLocation(cfg.sos_settings?.include_location ?? true);
        if (cfg.sos_settings?.countdown_seconds) {
          setSecondsLeft(Math.max(5, Math.min(10, cfg.sos_settings.countdown_seconds)));
        }
      })
      .catch(() => {
        // Use defaults
      });

    return () => {
      active = false;
    };
  }, [open, initialSeconds]);

  useEffect(() => {
    if (!open || sending || result || error) return;
    if (secondsLeft <= 0) {
      void dispatchNow();
      return;
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [open, secondsLeft, sending, result, error, dispatchNow]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Konfirmasi Pengiriman Darurat SOS"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-3xl border border-rose-200 bg-white p-6 shadow-2xl space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-rose-700">
            <AlertTriangleIcon className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              {result
                ? 'Peringatan Darurat Terkirim'
                : sending
                  ? 'Mengirim SOS ke Telegram...'
                  : triggerSource === 'crisis_chat'
                    ? 'Deteksi Krisis — Mengirim Sinyal SOS'
                    : 'Mengirim Sinyal Darurat SOS'}
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {result
                ? 'Notifikasi darurat telah dikirim di background ke kontak Telegram aktif Anda.'
                : 'Pesan darurat & lokasi GPS akan dikirim otomatis ke semua kontak Telegram aktif jika tidak dibatalkan.'}
            </p>
          </div>
        </div>

        {!result && !error && !sending ? (
          <div className="rounded-2xl bg-rose-50 p-4 text-center space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
              Mengirim otomatis dalam
            </p>
            <p className="text-4xl font-black text-rose-700 tabular-nums">{secondsLeft}</p>
            <p className="text-[11px] text-rose-600">
              Tekan Batalkan jika tombol tertekan tidak sengaja.
            </p>
          </div>
        ) : null}

        {sending ? (
          <div className="flex items-center justify-center gap-2 rounded-2xl bg-slate-50 p-5 text-sm font-semibold text-slate-700">
            <SpinnerIcon className="h-5 w-5 animate-spin text-rose-600" />
            <span>Mengambil lokasi & mengirim pesan Telegram...</span>
          </div>
        ) : null}

        {result ? (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 space-y-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-bold">
              <CheckCircleIcon className="h-4 w-4 text-emerald-700" />
              <span>
                Terkirim ke {result.sent_count} dari {result.total_active} kontak aktif
                {result.location_included ? ' (dengan Pin Lokasi GPS)' : ''}.
              </span>
            </div>
            {result.sent_to.length > 0 ? (
              <ul className="list-disc pl-5 text-[11px]">
                {result.sent_to.map((r) => (
                  <li key={r.id}>
                    {r.name} ({r.phone})
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900 space-y-2">
            <p className="font-bold">{error}</p>
            <p className="text-[11px]">
              Anda tetap dapat menghubungi layanan darurat nasional <b>119</b> secara langsung.
            </p>
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
          {!result && !error && !sending ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batalkan
              </button>
              <button
                type="button"
                onClick={() => void dispatchNow()}
                className="rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-rose-700"
              >
                Kirim Sekarang
              </button>
            </>
          ) : (
            <>
              <a
                href="tel:119"
                className="rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-800"
              >
                Telepon 119
              </a>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
              >
                Tutup
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

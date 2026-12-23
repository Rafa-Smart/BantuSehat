'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { getSosConfig, triggerSosAlert } from '@/composition/sos';
import type { SosTriggerResponse } from '@/domain/entities/emergency-ice';
import { readGps } from './read-gps';

export interface SosCountdownOptions {
  open: boolean;
  triggerSource: 'manual_sos' | 'crisis_chat';
  initialSeconds: number;
  customMessage?: string;
}

export interface SosCountdownState {
  secondsLeft: number;
  sending: boolean;
  result: SosTriggerResponse | null;
  error: string | null;
  dispatchNow: () => Promise<void>;
}

const subscribeNever = () => () => {};
const clampSeconds = (seconds: number) => Math.max(5, Math.min(10, seconds));

export function useSosCountdown({
  open,
  triggerSource,
  initialSeconds,
  customMessage,
}: SosCountdownOptions): SosCountdownState {
  const [secondsLeft, setSecondsLeft] = useState(initialSeconds);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<SosTriggerResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [includeLocation, setIncludeLocation] = useState(true);
  const dispatchedRef = useRef(false);

  // Modal dibuka/ditutup atau durasi berubah: reset hasil sebelumnya saat render, bukan di effect.
  // Hanya di klien (seperti effect dulu), jadi SSR tetap menampilkan initialSeconds apa adanya.
  const isClient = useSyncExternalStore(subscribeNever, () => true, () => false);
  const [resetFor, setResetFor] = useState<{ open: boolean; initialSeconds: number } | null>(null);
  if (isClient && (resetFor?.open !== open || resetFor.initialSeconds !== initialSeconds)) {
    setResetFor({ open, initialSeconds });
    setResult(null);
    setError(null);
    setSending(false);
    if (open) setSecondsLeft(clampSeconds(initialSeconds));
  }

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
    dispatchedRef.current = false;
    if (!open) return;
    let active = true;

    void getSosConfig()
      .then((cfg) => {
        if (!active) return;
        setIncludeLocation(cfg.sos_settings?.include_location ?? true);
        if (cfg.sos_settings?.countdown_seconds) {
          setSecondsLeft(clampSeconds(cfg.sos_settings.countdown_seconds));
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
    // Kirim otomatis dari callback timer saat hitung mundur mencapai nol (bukan setState di badan effect).
    const timer = window.setTimeout(() => {
      if (secondsLeft <= 1) {
        setSecondsLeft(0);
        void dispatchNow();
        return;
      }
      setSecondsLeft((prev) => prev - 1);
    }, secondsLeft <= 0 ? 0 : 1000);
    return () => window.clearTimeout(timer);
  }, [open, secondsLeft, sending, result, error, dispatchNow]);

  return { secondsLeft, sending, result, error, dispatchNow };
}

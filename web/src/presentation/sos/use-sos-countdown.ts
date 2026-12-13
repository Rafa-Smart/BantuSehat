'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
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

  return { secondsLeft, sending, result, error, dispatchNow };
}

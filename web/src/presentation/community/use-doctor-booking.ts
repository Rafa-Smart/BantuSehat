'use client';

import { useCallback, useEffect, useState } from 'react';
import { ACTION_COOLDOWN } from '@/domain/security/escalating-cooldown';
import { useCooldownGuard } from '@/presentation/security/use-cooldown-guard';
import { communityJson, communityRequest, type DoctorSlot } from '@/composition/community';

const errorMessage = (cause: unknown, fallback: string) => (cause instanceof Error ? cause.message : fallback);

/** Memuat jadwal terbuka seorang dokter dan memesan satu slot. Pasang `key={doctorId}` agar keadaan ikut reset. */
export function useDoctorBooking(doctorId: string, onBooked?: () => void) {
  const [slots, setSlots] = useState<DoctorSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<DoctorSlot | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const cooldown = useCooldownGuard('book-appointment', ACTION_COOLDOWN, false);
  const [booked, setBooked] = useState(false);

  const fetchSlots = useCallback(async () => {
    try {
      setSlots(await communityRequest<DoctorSlot[]>(`/doctors/${doctorId}/slots`));
    } catch (cause) {
      setError(errorMessage(cause, 'Jadwal gagal dimuat.'));
    }
  }, [doctorId]);

  useEffect(() => {
    let cancelled = false;
    communityRequest<DoctorSlot[]>(`/doctors/${doctorId}/slots`)
      .then((list) => {
        if (!cancelled) setSlots(list);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(errorMessage(cause, 'Jadwal gagal dimuat.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId]);

  const book = useCallback(async () => {
    if (!selectedSlot || busy) return;
    if (!cooldown.guard()) return;
    setBusy(true);
    setError('');
    try {
      await communityRequest('/appointments', communityJson('POST', { slot_id: selectedSlot.id, note: note.trim() }));
      setSlots((current) => current.filter((item) => item.id !== selectedSlot.id));
      setSelectedSlot(null);
      setNote('');
      setBooked(true);
      onBooked?.();
    } catch (cause) {
      setError(errorMessage(cause, 'Jadwal gagal dipesan.'));
      setSelectedSlot(null);
      await fetchSlots();
    } finally {
      setBusy(false);
    }
  }, [selectedSlot, busy, note, onBooked, fetchSlots, cooldown]);

  return { slots, loading, error, selectedSlot, setSelectedSlot, note, setNote, busy, booked, book, cooldown };
}

export type DoctorBookingState = ReturnType<typeof useDoctorBooking>;

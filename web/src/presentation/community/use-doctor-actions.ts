'use client';

import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { communityJson, communityRequest } from '@/composition/community';
import type { SlotUpdatePayload } from '@/domain/community/slot-update';
import { useSlotForm } from './use-slot-form';

export interface DoctorActionContext {
  load: () => Promise<void>;
  setMessage: Dispatch<SetStateAction<string>>;
  busy: boolean;
  setBusy: Dispatch<SetStateAction<boolean>>;
}

export function useDoctorApplication(
  { load, setMessage, busy, setBusy }: DoctorActionContext,
  specialty: string,
) {
  const [reapplying, setReapplying] = useState(false);
  const [license, setLicense] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [followUpProof, setFollowUpProof] = useState<File | null>(null);

  async function apply(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(
        '/doctor/apply',
        communityJson('POST', { specialty: specialty.trim(), license_reference: license.trim() }),
      );
      if (proof) {
        const form = new FormData();
        form.append('photo', proof);
        try {
          await communityRequest('/doctor/proof', { method: 'POST', body: form });
        } catch (uploadCause) {
          setProof(null);
          setReapplying(false);
          await load();
          setMessage(
            `Pengajuan profil tersimpan, tetapi foto bukti gagal diunggah: ${
              uploadCause instanceof Error ? uploadCause.message : 'coba unggah ulang di bawah.'
            }`,
          );
          return;
        }
      }
      setProof(null);
      setReapplying(false);
      setMessage(
        proof
          ? 'Pengajuan dan bukti terkirim. Admin akan memeriksanya.'
          : 'Pengajuan terkirim. Unggah bukti agar admin dapat memverifikasi.',
      );
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Pengajuan gagal.');
    } finally {
      setBusy(false);
    }
  }

  async function uploadFollowUpProof(event: FormEvent) {
    event.preventDefault();
    if (!followUpProof || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const form = new FormData();
      form.append('photo', followUpProof);
      await communityRequest('/doctor/proof', { method: 'POST', body: form });
      setFollowUpProof(null);
      setMessage('Foto bukti berhasil diunggah. Menunggu tinjauan admin.');
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Unggah bukti gagal.');
    } finally {
      setBusy(false);
    }
  }

  return { reapplying, setReapplying, license, setLicense, setProof, followUpProof, setFollowUpProof, apply, uploadFollowUpProof };
}

export function useDoctorSlotActions({ load, setMessage, setBusy }: DoctorActionContext) {
  const form = useSlotForm();

  async function addSlots(event: FormEvent) {
    event.preventDefault();
    if (form.starts.length === 0) {
      setMessage('Tidak ada jadwal yang dapat dibuat dari pilihan ini.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(
        '/doctor/slots/bulk',
        communityJson('POST', { ...form.payload, starts_at: form.starts.map((d) => d.toISOString()) }),
      );
      await load();
      setMessage(`${form.starts.length} jadwal ditambahkan ke kalender.`);
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal ditambahkan.');
    } finally {
      setBusy(false);
    }
  }

  async function closeSlot(id: string) {
    try {
      await communityRequest(`/doctor/slots/${id}`, { method: 'DELETE' });
      await load();
      setMessage('Jadwal ditutup.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal ditutup.');
    }
  }

  async function updateSlot(id: string, payload: SlotUpdatePayload): Promise<boolean> {
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(`/doctor/slots/${id}`, communityJson('PATCH', payload));
      await load();
      setMessage('Jadwal diperbarui.');
      return true;
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Jadwal gagal diperbarui.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { slotForm: form, addSlots, closeSlot, updateSlot };
}

export function useDoctorAppointmentActions(
  { load, setMessage }: DoctorActionContext,
  doctorNotes: Record<string, string>,
) {
  const [savingNoteId, setSavingNoteId] = useState<string | null>(null);

  async function saveDoctorNote(appointmentId: string) {
    setSavingNoteId(appointmentId);
    setMessage('');
    try {
      await communityRequest(
        `/appointments/${appointmentId}/note`,
        communityJson('PATCH', { doctor_note: doctorNotes[appointmentId] ?? '' }),
      );
      setMessage('Catatan klinis konsultasi tersimpan.');
      await load();
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Catatan klinis gagal disimpan.');
    } finally {
      setSavingNoteId(null);
    }
  }

  async function act(id: string, action: 'confirm' | 'decline' | 'cancel' | 'complete') {
    setMessage('');
    try {
      await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action }));
      await load();
      if (action === 'complete') setMessage('Konsultasi ditandai selesai.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Permintaan gagal diproses.');
    }
  }

  return { savingNoteId, saveDoctorNote, act };
}

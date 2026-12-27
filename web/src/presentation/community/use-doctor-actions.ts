'use client';

import {
  tabAfterAction,
  type DoctorAppointmentAction,
  type DoctorAppointmentTab,
} from '@/domain/community/doctor-appointments';
import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { communityJson, communityRequest } from '@/composition/community';
import { composeLicenseReference, type ProfessionType } from '@/domain/community/doctor-credentials';
import type { SlotUpdatePayload } from '@/domain/community/slot-update';
import { useSlotForm } from './use-slot-form';

/** Hasil tindakan jadwal yang ditampilkan di dalam popup kalender (banner halaman tertutup popup). */
export interface SlotFeedback {
  tone: 'success' | 'error';
  text: string;
}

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
  const [sip, setSip] = useState('');
  const [professionType, setProfessionType] = useState<ProfessionType>('tenaga_medis');
  const [legalName, setLegalName] = useState('');
  const [proof, setProof] = useState<File | null>(null);
  const [followUpProof, setFollowUpProof] = useState<File | null>(null);

  async function apply(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(
        '/doctor/apply',
        communityJson('POST', {
          specialty: specialty.trim(),
          license_reference: composeLicenseReference(license, sip),
          profession_type: professionType,
          legal_name: legalName.trim(),
        }),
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

  return { reapplying, setReapplying, license, setLicense, sip, setSip, professionType, setProfessionType, legalName, setLegalName, setProof, followUpProof, setFollowUpProof, apply, uploadFollowUpProof };
}

export function useDoctorSlotActions({ load, setMessage, setBusy }: DoctorActionContext) {
  const form = useSlotForm();
  const [slotFeedback, setSlotFeedback] = useState<SlotFeedback | null>(null);
  const succeed = (text: string) => { setMessage(text); setSlotFeedback({ tone: 'success', text }); };
  const fail = (cause: unknown, fallback: string) => {
    const text = cause instanceof Error ? cause.message : fallback;
    setMessage(text);
    setSlotFeedback({ tone: 'error', text });
  };

  async function addSlots(event: FormEvent) {
    event.preventDefault();
    if (form.starts.length === 0) {
      fail(null, 'Tidak ada jadwal yang dapat dibuat: jam sudah lewat atau kurang dari 5 menit lagi.');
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
      succeed(`${form.starts.length} jadwal ditambahkan ke kalender.`);
    } catch (cause) {
      fail(cause, 'Jadwal gagal ditambahkan.');
    } finally {
      setBusy(false);
    }
  }

  async function closeSlot(id: string) {
    try {
      await communityRequest(`/doctor/slots/${id}`, { method: 'DELETE' });
      await load();
      succeed('Jadwal ditutup.');
    } catch (cause) {
      fail(cause, 'Jadwal gagal ditutup.');
    }
  }

  async function updateSlot(id: string, payload: SlotUpdatePayload): Promise<boolean> {
    setBusy(true);
    setMessage('');
    try {
      await communityRequest(`/doctor/slots/${id}`, communityJson('PATCH', payload));
      await load();
      succeed('Jadwal diperbarui.');
      return true;
    } catch (cause) {
      fail(cause, 'Jadwal gagal diperbarui.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { slotForm: form, addSlots, closeSlot, updateSlot, slotFeedback, clearSlotFeedback: () => setSlotFeedback(null) };
}

export function useDoctorAppointmentActions(
  { load, setMessage }: DoctorActionContext,
  doctorNotes: Record<string, string>,
  showTab: (tab: DoctorAppointmentTab) => void = () => {},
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

  async function act(id: string, action: DoctorAppointmentAction) {
    setMessage('');
    try {
      await communityRequest(`/appointments/${id}/action`, communityJson('POST', { action }));
      await load();
      showTab(tabAfterAction(action));
      if (action === 'complete') setMessage('Konsultasi ditandai selesai.');
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'Permintaan gagal diproses.');
    }
  }

  return { savingNoteId, saveDoctorNote, act };
}

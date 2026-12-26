'use client';

import { useState } from 'react';
import { updateMedicalProfile, type MedicalProfileData } from '@/composition/profile';

export interface MedicalDraft {
  fullName: string;
  birthDate: string;
  gender: 'male' | 'female' | '';
  phone: string;
  emergencyContact: string;
  address: string;
  nik: string;
  allergies: string[];
  chronicConditions: string[];
  regularMedications: string[];
}

export function draftFromProfile(p: MedicalProfileData): MedicalDraft {
  return {
    fullName: p.full_name || '',
    birthDate: p.birth_date || '',
    gender: p.gender || '',
    phone: p.phone || '',
    emergencyContact: p.emergency_contact || '',
    address: p.address || '',
    nik: p.nik || '',
    allergies: p.allergies || [],
    chronicConditions: p.chronic_conditions || [],
    regularMedications: p.regular_medications || [],
  };
}

/** State isian profil medis + simpan ke API (payload sama dengan formulir lama). */
export function useMedicalProfileDraft(initial: MedicalProfileData, onSaved?: (saved: MedicalProfileData) => void) {
  const [draft, setDraft] = useState<MedicalDraft>(() => draftFromProfile(initial));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const set = <K extends keyof MedicalDraft>(key: K, value: MedicalDraft[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));

  async function save(): Promise<boolean> {
    setSaving(true);
    setError('');
    setStatus('');
    try {
      const saved = await updateMedicalProfile({
        full_name: draft.fullName.trim(),
        birth_date: draft.birthDate.trim() || null,
        gender: draft.gender === 'male' || draft.gender === 'female' ? draft.gender : null,
        address: draft.address.trim() || null,
        phone: draft.phone.trim() || null,
        emergency_contact: draft.emergencyContact.trim() || null,
        allergies: draft.allergies,
        chronic_conditions: draft.chronicConditions,
        regular_medications: draft.regularMedications,
        nik: draft.nik.trim() || null,
      });
      setStatus('Profil medis tersimpan, terenkripsi, dan tersinkron ke pengingat Telegram.');
      onSaved?.(saved);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil medis.');
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { draft, set, saving, error, status, save };
}

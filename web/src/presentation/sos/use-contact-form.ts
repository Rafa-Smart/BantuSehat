'use client';

import { useCallback, useEffect, useState } from 'react';
import { validateSosPhone } from '@/composition/sos';
import type {
  EmergencyContactItem,
  EmergencySosSettings,
  SosValidatePhoneResponse,
} from '@/domain/entities/emergency-ice';

interface ContactFormDeps {
  contacts: EmergencyContactItem[];
  settings: EmergencySosSettings;
  setError: (message: string | null) => void;
  persistAll: (
    contacts: EmergencyContactItem[],
    settings: EmergencySosSettings,
    successMsg: string,
  ) => Promise<void>;
  deferInvite?: boolean;
}

export function useContactForm({ contacts, settings, setError, persistAll, deferInvite = false }: ContactFormDeps) {
  const [validating, setValidating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [relationInput, setRelationInput] = useState('');
  const [phoneCheck, setPhoneCheck] = useState<SosValidatePhoneResponse | null>(null);

  const runPhoneValidation = useCallback(async (rawPhone: string) => {
    const clean = rawPhone.trim();
    if (clean.length < 8) {
      setPhoneCheck(null);
      return null;
    }
    setValidating(true);
    setError(null);
    try {
      const res = await validateSosPhone(clean);
      setPhoneCheck(res);
      return res;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memvalidasi nomor.');
      return null;
    } finally {
      setValidating(false);
    }
  }, [setError]);

  useEffect(() => {
    const clean = phoneInput.trim();
    // phoneCheck sudah dikosongkan oleh changePhone/startEdit/resetForm di setiap perubahan nomor.
    if (deferInvite || clean.length < 8) return;
    const timer = window.setTimeout(() => {
      void runPhoneValidation(clean);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [phoneInput, runPhoneValidation, deferInvite]);

  const resetForm = () => {
    setEditingId(null);
    setNameInput('');
    setPhoneInput('');
    setRelationInput('');
    setPhoneCheck(null);
  };

  const handleAddOrUpdateContact = async () => {
    const name = nameInput.trim();
    const phone = phoneInput.trim();
    if (!name || phone.length < 8) {
      setError('Nama dan nomor telepon minimal 8 digit wajib diisi.');
      return;
    }

    // Validate against Telegram DB if not yet validated for current phone
    let check = phoneCheck;
    if (!check && !deferInvite) {
      setValidating(true);
      try {
        check = await validateSosPhone(phone);
        setPhoneCheck(check);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal validasi nomor.');
        setValidating(false);
        return;
      } finally {
        setValidating(false);
      }
    }

    const nextItem: EmergencyContactItem = {
      id: editingId ?? (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `sos-${Date.now()}`),
      name,
      phone,
      relation: relationInput.trim() || null,
      is_active: true,
      // Tersambung hanya setelah penerima menekan Start di tautan undangan (server yang menentukan).
      telegram_linked: false,
      telegram_username: null,
      invite_token: check?.invite_token ?? null,
      invite_link: check?.invite_link ?? null,
    };

    const nextContacts = editingId
      ? contacts.map((c) => (c.id === editingId ? nextItem : c))
      : [...contacts, nextItem];

    await persistAll(
      nextContacts,
      settings,
      check?.found
        ? `Kontak ${name} tersimpan & terhubung ke Telegram.`
        : `Kontak ${name} tersimpan. Bagikan link undangan Telegram agar aktif menerima SOS.`,
    );
    resetForm();
  };

  const startEdit = (c: EmergencyContactItem) => {
    setEditingId(c.id);
    setNameInput(c.name);
    setPhoneInput(c.phone);
    setRelationInput(c.relation ?? '');
    setPhoneCheck(null);
  };

  const changePhone = (value: string) => {
    setPhoneInput(value);
    setPhoneCheck(null);
  };

  return {
    validating,
    editingId,
    nameInput,
    setNameInput,
    phoneInput,
    changePhone,
    relationInput,
    setRelationInput,
    phoneCheck,
    resetForm,
    startEdit,
    handleAddOrUpdateContact,
  };
}

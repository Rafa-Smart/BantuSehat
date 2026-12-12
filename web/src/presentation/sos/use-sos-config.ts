'use client';

import { useCallback, useEffect, useState } from 'react';
import { getSosConfig, saveSosConfig } from '@/composition/sos';
import type {
  EmergencyContactItem,
  EmergencySosSettings,
} from '@/domain/entities/emergency-ice';

export const DEFAULT_TEMPLATE =
  'Saya sedang dalam kondisi darurat dan membutuhkan bantuan segera. Mohon hubungi saya atau kirim pertolongan ke lokasi saya.';

export type SosSaveHandler = (
  contacts: EmergencyContactItem[],
  settings: EmergencySosSettings,
) => void;

export function useSosConfig(onSaved?: SosSaveHandler) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [contacts, setContacts] = useState<EmergencyContactItem[]>([]);
  const [settings, setSettings] = useState<EmergencySosSettings>({
    message_template: DEFAULT_TEMPLATE,
    include_location: true,
    auto_alert_on_crisis_chat: true,
    countdown_seconds: 7,
  });

  const loadConfig = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const cfg = await getSosConfig();
      setContacts(cfg.emergency_contacts || []);
      setSettings({
        message_template: cfg.sos_settings?.message_template || DEFAULT_TEMPLATE,
        include_location: cfg.sos_settings?.include_location ?? true,
        auto_alert_on_crisis_chat: cfg.sos_settings?.auto_alert_on_crisis_chat ?? true,
        countdown_seconds: cfg.sos_settings?.countdown_seconds ?? 7,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat kontak darurat.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const persistAll = async (
    nextContacts: EmergencyContactItem[],
    nextSettings: EmergencySosSettings,
    successMsg: string,
  ) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const updated = await saveSosConfig({
        emergency_contacts: nextContacts.map((c) => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          relation: c.relation ?? null,
          is_active: c.is_active,
          invite_token: c.invite_token ?? null,
        })),
        sos_settings: nextSettings,
      });
      setContacts(updated.emergency_contacts || []);
      setSettings(updated.sos_settings);
      setNotice(successMsg);
      onSaved?.(updated.emergency_contacts || [], updated.sos_settings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  return {
    loading,
    saving,
    error,
    setError,
    notice,
    contacts,
    settings,
    setSettings,
    loadConfig,
    persistAll,
  };
}

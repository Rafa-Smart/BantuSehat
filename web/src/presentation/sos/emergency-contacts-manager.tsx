'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import type {
  EmergencyContactItem,
  EmergencySosSettings,
} from '@/domain/entities/emergency-ice';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
} from '@/presentation/components/icons';
import { ContactFormCard } from './contact-form-card';
import { ContactList } from './contact-list';
import { SosTemplateSettingsCard } from './sos-template-settings-card';
import { useContactForm } from './use-contact-form';
import { useInviteSharing } from './use-invite-sharing';
import { usePendingLinkRefresh } from './use-pending-link-refresh';
import { useSosConfig } from './use-sos-config';

interface EmergencyContactsManagerProps {
  compact?: boolean;
  /** Link undangan baru muncul setelah kontak disimpan (tanpa pratinjau/pengecekan saat mengetik nomor). */
  deferInvite?: boolean;
  onSaved?: (contacts: EmergencyContactItem[], settings: EmergencySosSettings) => void;
}

export function EmergencyContactsManager({
  compact = false,
  deferInvite = false,
  onSaved,
}: EmergencyContactsManagerProps) {
  const config = useSosConfig(onSaved);
  const { loading, saving, error, notice, contacts, settings } = config;
  const form = useContactForm({
    contacts,
    settings,
    setError: config.setError,
    persistAll: config.persistAll,
    deferInvite,
  });
  const invites = useInviteSharing(config.setError);
  usePendingLinkRefresh(deferInvite && contacts.some((c) => !c.telegram_linked), config.refresh);

  const handleToggleActive = async (id: string) => {
    const nextContacts = contacts.map((c) =>
      c.id === id ? { ...c, is_active: !c.is_active } : c,
    );
    await config.persistAll(nextContacts, settings, 'Status penerima SOS diperbarui.');
  };

  const handleDelete = async (id: string) => {
    const nextContacts = contacts.filter((c) => c.id !== id);
    await config.persistAll(nextContacts, settings, 'Kontak darurat dihapus.');
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
        <BusySkeleton />
        <span>Memuat kontak darurat Telegram...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Kontak Darurat Telegram (Gratis & Otomatis)
          </h3>
          <p className="text-sm text-slate-500 mt-0.5">
            {deferInvite
              ? 'Simpan kontak dulu, lalu bagikan link undangan agar kontak menekan Start 1x di Telegram.'
              : 'Nomor dicek ke database Telegram. Jika belum terdaftar, salin link undangan lalu minta kontak menekan Start 1x.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void config.loadConfig()}
          className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          Refresh Status
        </button>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-800">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800">
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      <ContactFormCard
        nameInput={form.nameInput}
        onNameChange={form.setNameInput}
        phoneInput={form.phoneInput}
        onPhoneChange={form.changePhone}
        relationInput={form.relationInput}
        onRelationChange={form.setRelationInput}
        validating={form.validating}
        saving={saving}
        editingId={form.editingId}
        phoneCheck={form.phoneCheck}
        copiedId={invites.copiedId}
        onCopy={(key, link) => void invites.handleCopyInvite(key, link)}
        deferInvite={deferInvite}
        onSubmit={() => void form.handleAddOrUpdateContact()}
        onCancelEdit={form.resetForm}
      />

      <ContactList
        contacts={contacts}
        copiedId={invites.copiedId}
        onToggleActive={(id) => void handleToggleActive(id)}
        onEdit={form.startEdit}
        onDelete={(id) => void handleDelete(id)}
        onCopyInvite={(key, link) => void invites.handleCopyInvite(key, link)}
        onShareInvite={(name, link) => void invites.handleShareInvite(name, link)}
        hidePending={deferInvite}
      />

      {!compact ? (
        <SosTemplateSettingsCard
          settings={settings}
          setSettings={config.setSettings}
          saving={saving}
          onSave={() =>
            void config.persistAll(contacts, settings, 'Template & pengaturan SOS disimpan.')
          }
        />
      ) : null}
    </div>
  );
}

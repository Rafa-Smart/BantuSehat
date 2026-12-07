'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  getSosConfig,
  saveSosConfig,
  validateSosPhone,
} from '@/data/sos/sos-client';
import type {
  EmergencyContactItem,
  EmergencySosSettings,
  SosValidatePhoneResponse,
} from '@/domain/entities/emergency-ice';
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  SpinnerIcon,
} from '@/presentation/components/icons';

interface EmergencyContactsManagerProps {
  compact?: boolean;
  onSaved?: (contacts: EmergencyContactItem[], settings: EmergencySosSettings) => void;
}

const DEFAULT_TEMPLATE =
  'Saya sedang dalam kondisi darurat dan membutuhkan bantuan segera. Mohon hubungi saya atau kirim pertolongan ke lokasi saya.';

export function EmergencyContactsManager({
  compact = false,
  onSaved,
}: EmergencyContactsManagerProps) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [validating, setValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [contacts, setContacts] = useState<EmergencyContactItem[]>([]);
  const [settings, setSettings] = useState<EmergencySosSettings>({
    message_template: DEFAULT_TEMPLATE,
    include_location: true,
    auto_alert_on_crisis_chat: true,
    countdown_seconds: 7,
  });

  // Add / Edit form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [relationInput, setRelationInput] = useState('');
  const [phoneCheck, setPhoneCheck] = useState<SosValidatePhoneResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
  }, []);

  useEffect(() => {
    const clean = phoneInput.trim();
    if (clean.length < 8) {
      setPhoneCheck(null);
      return;
    }
    const timer = window.setTimeout(() => {
      void runPhoneValidation(clean);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [phoneInput, runPhoneValidation]);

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
    if (!check) {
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
      telegram_linked: check.found,
      telegram_username: check.telegram_username,
      invite_token: check.invite_token,
      invite_link: check.invite_link,
    };

    const nextContacts = editingId
      ? contacts.map((c) => (c.id === editingId ? nextItem : c))
      : [...contacts, nextItem];

    await persistAll(
      nextContacts,
      settings,
      check.found
        ? `Kontak ${name} tersimpan & terhubung ke Telegram.`
        : `Kontak ${name} tersimpan. Bagikan link undangan Telegram agar aktif menerima SOS.`,
    );
    resetForm();
  };

  const handleToggleActive = async (id: string) => {
    const nextContacts = contacts.map((c) =>
      c.id === id ? { ...c, is_active: !c.is_active } : c,
    );
    await persistAll(nextContacts, settings, 'Status penerima SOS diperbarui.');
  };

  const handleDelete = async (id: string) => {
    const nextContacts = contacts.filter((c) => c.id !== id);
    await persistAll(nextContacts, settings, 'Kontak darurat dihapus.');
  };

  const handleCopyInvite = async (key: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      setError('Gagal menyalin tautan undangan.');
    }
  };

  const handleShareInvite = async (contactName: string, link: string) => {
    const text = `Halo ${contactName}, klik tautan ini lalu tekan Start di Telegram agar saya bisa mengirim sinyal darurat SOS ke Anda via BantuSehat:\n${link}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Undangan Kontak Darurat BantuSehat', text, url: link });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await handleCopyInvite(contactName, link);
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
        <SpinnerIcon className="h-4 w-4 animate-spin" />
        <span>Memuat kontak darurat Telegram...</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Kontak Darurat Telegram (Gratis & Otomatis)
          </h3>
          <p className="text-xs text-slate-500">
            Nomor dicek ke database Telegram. Jika belum terdaftar, salin link undangan lalu minta kontak menekan Start 1x.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadConfig()}
          className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          Refresh Status
        </button>
      </div>

      {error ? (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
          <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      ) : null}

      {notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      ) : null}

      {/* Form tambah / edit kontak */}
      <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3">
        <div className="grid gap-2.5 sm:grid-cols-3">
          <input
            type="text"
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Nama (mis. Ibu, Budi)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500"
          />
          <div className="relative">
            <input
              type="tel"
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                setPhoneCheck(null);
              }}
              placeholder="No HP (0812xxx) — dicek otomatis"
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500"
            />
            {validating ? (
              <span className="mt-1 block text-[10px] font-medium text-teal-700">
                Memeriksa status Telegram otomatis...
              </span>
            ) : null}
          </div>
          <input
            type="text"
            value={relationInput}
            onChange={(e) => setRelationInput(e.target.value)}
            placeholder="Hubungan (Orang Tua, Teman)"
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-500"
          />
        </div>

        {phoneCheck ? (
          <div
            className={`rounded-xl border px-3 py-2 text-xs ${
              phoneCheck.found
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            {phoneCheck.found ? (
              <p className="font-semibold">
                ✅ Nomor terdaftar di BantuSehat &amp; sudah login Telegram
                {phoneCheck.telegram_username ? ` (@${phoneCheck.telegram_username})` : ''}. Siap menerima SOS otomatis!
              </p>
            ) : (
              <div className="space-y-1.5">
                <p className="font-semibold">
                  {phoneCheck.has_account
                    ? '⚠️ Nomor ada di BantuSehat, tetapi pemiliknya belum pernah login Telegram di aplikasi.'
                    : '⚠️ Nomor belum terdaftar & belum pernah login Telegram di BantuSehat.'}
                </p>
                <p className="text-[11px]">
                  {phoneCheck.has_account
                    ? 'Minta penerima login Telegram di aplikasi BantuSehat, atau kirim link undangan ini agar mereka tekan Start di Telegram 1x:'
                    : 'Simpan kontak lalu kirim tautan undangan ini agar penerima menekan '}
                  {!phoneCheck.has_account ? <b>Start</b> : null}
                  {!phoneCheck.has_account ? ' di Telegram 1x:' : null}
                </p>
                {phoneCheck.invite_link ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="max-w-full truncate rounded-lg bg-white/80 px-2 py-1 text-[11px] text-slate-700">
                      {phoneCheck.invite_link}
                    </code>
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite('preview', phoneCheck.invite_link!)}
                      className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      {copiedId === 'preview' ? 'Tersalin!' : 'Salin Link'}
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving || validating}
            onClick={() => void handleAddOrUpdateContact()}
            className="rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan Kontak' : '+ Tambah Kontak Darurat'}
          </button>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600"
            >
              Batal Edit
            </button>
          ) : null}
        </div>
      </div>

      {/* Daftar kontak */}
      <div className="space-y-2">
        {contacts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-3 text-center text-xs text-slate-500">
            Belum ada kontak darurat. Tambahkan minimal 1 kontak keluarga atau teman.
          </p>
        ) : (
          contacts.map((c) => (
            <div
              key={c.id}
              className="rounded-2xl border border-slate-200 bg-white p-3 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-900">{c.name}</span>
                    {c.relation ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.relation}
                      </span>
                    ) : null}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        c.telegram_linked
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {c.telegram_linked
                        ? `Terhubung${c.telegram_username ? ` (@${c.telegram_username})` : ''}`
                        : 'Menunggu Start Telegram'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">{c.phone}</p>
                </div>

                <div className="flex items-center gap-1.5">
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-slate-700">
                    <input
                      type="checkbox"
                      checked={c.is_active}
                      onChange={() => void handleToggleActive(c.id)}
                      className="rounded border-slate-300 text-teal-600"
                    />
                    Kirim SOS
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingId(c.id);
                      setNameInput(c.name);
                      setPhoneInput(c.phone);
                      setRelationInput(c.relation ?? '');
                      setPhoneCheck(null);
                    }}
                    className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDelete(c.id)}
                    className="rounded-lg border border-rose-200 px-2 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    Hapus
                  </button>
                </div>
              </div>

              {!c.telegram_linked && c.invite_link ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50/70 px-2.5 py-2">
                  <span className="text-[11px] text-amber-900">
                    Kirim link undangan ini ke {c.name} agar terhubung:
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyInvite(c.id, c.invite_link!)}
                      className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-amber-900 ring-1 ring-amber-200"
                    >
                      {copiedId === c.id ? 'Tersalin!' : 'Salin Link'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleShareInvite(c.name, c.invite_link!)}
                      className="rounded-lg bg-amber-900 px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Bagikan
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ))
        )}
      </div>

      {/* Pengaturan template pesan & lokasi */}
      {!compact ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 space-y-3">
          <h4 className="text-xs font-bold text-slate-900">
            Template Pesan & Pengaturan Pengiriman
          </h4>
          <textarea
            rows={3}
            value={settings.message_template}
            onChange={(e) =>
              setSettings((prev) => ({ ...prev, message_template: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 outline-none focus:border-teal-500"
            placeholder="Tulis template pesan darurat Anda..."
          />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={settings.include_location}
                onChange={(e) =>
                  setSettings((prev) => ({ ...prev, include_location: e.target.checked }))
                }
                className="rounded border-slate-300 text-teal-600"
              />
              Sertakan Pin Lokasi GPS & Google Maps otomatis
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <span>Countdown:</span>
              <select
                value={settings.countdown_seconds}
                onChange={(e) =>
                  setSettings((prev) => ({
                    ...prev,
                    countdown_seconds: Number(e.target.value),
                  }))
                }
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs"
              >
                {[5, 6, 7, 8, 9, 10].map((sec) => (
                  <option key={sec} value={sec}>
                    {sec} detik
                  </option>
                ))}
              </select>
            </label>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={() => void persistAll(contacts, settings, 'Template & pengaturan SOS disimpan.')}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {saving ? 'Menyimpan...' : 'Simpan Template & Pengaturan SOS'}
          </button>
        </div>
      ) : null}
    </div>
  );
}

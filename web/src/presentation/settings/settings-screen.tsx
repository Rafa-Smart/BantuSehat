'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import { deletePatientAccount, loadPatientDataCopy } from '@/data/settings/patient-account-client';
import type { StoredAccountSession } from '@/domain/entities/multi-account';
import {
  SettingsGearIcon,
  CheckCircleIcon,
  AlertTriangleIcon,
  HealthAndSafetyIcon,
  TuneIcon,
} from '../components/icons';
import { TelegramReminderCard } from './telegram-reminder-card';
import { NotificationPreferencesCard } from './notification-preferences-card';
import { MedicalProfileSection } from '../profile/medical-profile-section';
import './settings-screen.css';

export type SettingsTabId = 'akun' | 'profil' | 'notifikasi' | 'privasi';

const SETTINGS_TABS: ReadonlyArray<{ id: SettingsTabId; label: string }> = [
  { id: 'akun', label: 'Akun & Keluarga' },
  { id: 'profil', label: 'Profil Medis' },
  { id: 'notifikasi', label: 'Notifikasi & Telegram' },
  { id: 'privasi', label: 'Aksesibilitas & Privasi' },
];

export interface SettingsScreenProps {
  initialAccount?: StoredAccountSession | null;
  initialTab?: SettingsTabId;
  accounts?: StoredAccountSession[];
  onSwitchAccount?: (userId: string) => Promise<void> | void;
  switchError?: string | null;
  onAddGoogleAccount?: () => void;
  onRemoveAccount?: (userId: string) => void;
  onSetAccountNickname?: (userId: string, nickname: string) => void | Promise<void>;
  onLogout?: () => void;
  onLogoutAll?: () => void;
  onDeleteAccount?: () => Promise<void> | void;
  highContrast?: boolean;
  onToggleHighContrast?: () => void;
}

export function SettingsScreen({
  initialAccount,
  initialTab = 'akun',
  accounts = [],
  onSwitchAccount,
  switchError,
  onAddGoogleAccount,
  onRemoveAccount,
  onSetAccountNickname,
  onLogout,
  onLogoutAll,
  onDeleteAccount,
  highContrast = false,
  onToggleHighContrast,
}: SettingsScreenProps) {
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [editingNicknameId, setEditingNicknameId] = useState<string | null>(null);
  const [nicknameDraft, setNicknameDraft] = useState('');
  const [savingNickname, setSavingNickname] = useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const hash = window.location.hash;
    if (hash === '#telegram' || hash === '#notifikasi') {
      queueMicrotask(() => setActiveTab('notifikasi'));
    } else if (hash === '#profil-medis') {
      queueMicrotask(() => setActiveTab('profil'));
    } else if (hash === '#aksesibilitas-privasi') {
      queueMicrotask(() => setActiveTab('privasi'));
    }
  }, []);

  const activeAccount = initialAccount || (accounts.length > 0 ? accounts[0] : null);

  const handleSwitch = async (userId: string) => {
    if (userId === activeAccount?.userId) return;
    setSwitchingId(userId);
    try {
      await onSwitchAccount?.(userId);
    } finally {
      setSwitchingId(null);
    }
  };

  const handleSaveNickname = async (userId: string) => {
    setSavingNickname(true);
    try {
      await onSetAccountNickname?.(userId, nicknameDraft.trim().slice(0, 32));
      setEditingNicknameId(null);
    } finally {
      setSavingNickname(false);
    }
  };

  const handleDownloadCopy = async () => {
    try {
      const { chat, screening } = await loadPatientDataCopy();
      const payload = {
        exported_at: new Date().toISOString(),
        patient: activeAccount
          ? {
              user_id: activeAccount.userId,
              email: activeAccount.email,
              display_name: activeAccount.displayName,
            }
          : null,
        chat_history: chat,
        screening_history: screening,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `healty-rekam-medis-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch {
      setDeleteError('Salinan rekam medis belum dapat dibuat. Periksa koneksi lalu coba lagi.');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim() !== 'HAPUS AKUN') return;
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await deletePatientAccount();
      await onDeleteAccount?.();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Penghapusan akun belum berhasil.');
    } finally {
      setDeletingAccount(false);
    }
  };

  return (
    <div className={`settings-page ${highContrast ? 'settings-page--hc' : ''}`}>
      {/* Hero Banner */}
      <header className="settings-hero">
        <div className="settings-hero__copy">
          <div className="settings-hero__eyebrow">
            <SettingsGearIcon size={14} />
            <span>Pengaturan Akun &amp; Keamanan Medis</span>
          </div>
          <h1>Profil &amp; Multi-Akun Keluarga</h1>
          <p>
            Kelola sesi keluarga, profil medis pasien, preferensi notifikasi multi-kanal, keterbacaan
            lansia, dan hak privasi data sesuai UU PDP No. 27/2022.
          </p>
          <div className="settings-hero__actions">
            <button
              type="button"
              onClick={onAddGoogleAccount}
              className="settings-hero__cta"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.545,10.239v3.821h5.445c-0.712,2.315-2.647,3.972-5.445,3.972c-3.332,0-6.033-2.701-6.033-6.032s2.701-6.032,6.033-6.032c1.498,0,2.866,0.549,3.921,1.453l2.814-2.814C17.503,2.988,15.139,2,12.545,2C7.021,2,2.543,6.477,2.543,12s4.478,10,10.002,10c8.396,0,10.249-7.85,9.426-11.761H12.545z" />
              </svg>
              <span>+ Tambahkan Akun Google</span>
            </button>
          </div>
        </div>
        <Image
          src="/dashboard-clone/67925a58.webp"
          alt=""
          width={200}
          height={200}
          className="settings-hero__mascot"
          priority
        />
      </header>

      {/* Interactive Tab Navbar */}
      <div
        role="tablist"
        aria-label="Navigasi bagian pengaturan"
        className="settings-tabs"
      >
        {SETTINGS_TABS.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              id={`tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`panel-${tab.id}`}
              onClick={() => setActiveTab(tab.id)}
              className="settings-tab"
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main Tab Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {activeTab === 'akun' && (
          <>
            {/* Card 1: Hero Profil Akun Aktif (Span 8) */}
            <section
              id="panel-akun"
              role="tabpanel"
              aria-labelledby="tab-akun"
              className="settings-card lg:col-span-8 p-6 sm:p-7 flex flex-col justify-between"
            >
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#edf3f5] pb-4 mb-6">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[11px] font-extrabold text-emerald-800 uppercase tracking-wider">
                  Sesi Pasien Aktif
                </span>
              </div>
              <span className="text-xs px-3 py-1 rounded-full bg-[#eaf6f7] text-[#0c5260] font-bold border border-[#d7ecee]">
                Penyedia: {activeAccount?.provider === 'google' ? 'Google Workspace / OAuth' : 'Email Terverifikasi'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
              <div className="relative shrink-0">
                {activeAccount?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeAccount.avatarUrl}
                    alt={activeAccount.displayName || 'Avatar Pasien'}
                    className="w-20 h-20 rounded-2xl object-cover ring-2 ring-[#cce6ea] shadow-xs"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#d5f1ef] to-[#e9f5fb] text-[#0b4057] flex items-center justify-center font-black text-2xl ring-2 ring-[#cce6ea]">
                    {activeAccount?.displayName ? activeAccount.displayName.charAt(0).toUpperCase() : 'P'}
                  </div>
                )}
                <div
                  className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs ring-2 ring-white"
                  title="Terverifikasi"
                >
                  <CheckCircleIcon size={14} />
                </div>
              </div>

              <div className="space-y-1.5 flex-1 min-w-0">
                <h2
                  id="active-profile-heading"
                  className="text-2xl font-extrabold text-[#0b2d3d] tracking-tight truncate"
                >
                  {activeAccount?.nickname || activeAccount?.displayName || 'Pengguna Pasien'}
                </h2>
                <p className="text-sm font-semibold text-[#4d6977] truncate">
                  {activeAccount?.email || 'pasien@bantusehat.id'}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#294957] bg-[#f3f7f8] px-2.5 py-1 rounded-lg border border-[#e1eaef]">
                    NIK: 3201************
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                    Ringkasan Kesehatan: Pratinjau
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 pt-4 border-t border-[#edf3f5] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs font-semibold text-[#526e7b]">
              <span>
                UUID Sesi:{' '}
                <code className="text-[#0b2d3d] font-mono text-[11px] bg-[#f3f7f8] px-1.5 py-0.5 rounded">
                  {activeAccount?.userId || 'session-active'}
                </code>
              </span>
              <span>
                Aktivitas Terakhir:{' '}
                <strong className="text-[#0b2d3d] font-bold">
                  {activeAccount?.lastActiveAt
                    ? new Date(activeAccount.lastActiveAt).toLocaleString('id-ID')
                    : 'Baru saja'}
                </strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {onLogout ? (
                <button
                  type="button"
                  onClick={onLogout}
                  className="text-xs font-bold text-[#4d6977] hover:text-[#0b4057] hover:underline cursor-pointer"
                >
                  Keluar dari Akun Ini
                </button>
              ) : null}
              {onLogoutAll ? (
                <button
                  type="button"
                  onClick={onLogoutAll}
                  className="text-xs font-bold text-rose-700 hover:text-rose-800 hover:underline cursor-pointer"
                >
                  Keluar dari Semua Akun di Perangkat
                </button>
              ) : null}
            </div>
          </div>
        </section>

        {/* Card 2: Multi-Account Switcher Vault (Span 4) */}
        <section
          aria-labelledby="vault-heading"
          className="settings-card lg:col-span-4 p-6 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 id="vault-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
                Beralih Akun Cepat
              </h3>
              <span className="text-[11px] font-extrabold text-[#0c5260] bg-[#eaf6f7] border border-[#d7ecee] px-2.5 py-0.5 rounded-full">
                {accounts.length} / 5 Akun
              </span>
            </div>
            <p className="text-xs text-[#526e7b] leading-relaxed mb-4">
              Beralih antar akun yang tersimpan di perangkat ini. Riwayat medis pada server diakses sesuai sesi aktif.
            </p>

            {switchError && (
              <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {switchError}
              </p>
            )}

            {/* List Akun */}
            <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
              {accounts.map((acc) => {
                const isActive = acc.userId === activeAccount?.userId;
                const isSwitching = switchingId === acc.userId;
                const isEditing = editingNicknameId === acc.userId;

                return (
                  <div
                    key={acc.userId}
                    className={`p-3 rounded-2xl border transition-all ${
                      isActive
                        ? 'bg-[#eaf6f7] border-[#b6dfe3]'
                        : 'bg-white border-[#e1eaef] hover:border-[#b6dfe3] hover:bg-[#f5f9fa]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#d5f1ef] to-[#e9f5fb] text-[#0b4057] flex items-center justify-center font-extrabold text-xs shrink-0">
                          {acc.avatarUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={acc.avatarUrl} alt="" className="w-full h-full rounded-xl object-cover" />
                          ) : (
                            acc.displayName.charAt(0).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#0b2d3d] truncate">
                            {acc.nickname || acc.displayName}
                          </p>
                          <p className="text-[11px] text-[#526e7b] truncate">
                            {acc.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isActive ? (
                          <span className="text-[10px] font-extrabold text-emerald-800 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                            Sedang Digunakan
                          </span>
                        ) : (
                          <>
                            <button
                              type="button"
                              disabled={isSwitching}
                              onClick={() => handleSwitch(acc.userId)}
                              className="text-xs font-bold text-white bg-[#0d6873] hover:bg-[#0b5360] px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {isSwitching ? '...' : 'Beralih'}
                            </button>
                            {onRemoveAccount ? (
                              <button
                                type="button"
                                onClick={() => onRemoveAccount(acc.userId)}
                                title="Hapus akun dari perangkat ini"
                                aria-label={`Hapus ${acc.nickname || acc.displayName}`}
                                className="text-[#71858e] hover:text-rose-600 p-1.5 rounded-lg transition-colors cursor-pointer"
                              >
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                  <path d="M18 6 6 18M6 6l12 12" />
                                </svg>
                              </button>
                            ) : null}
                          </>
                        )}
                      </div>
                    </div>

                    {/* Inline Nickname Editor */}
                    {isEditing ? (
                      <div className="mt-2.5 pt-2.5 border-t border-[#d7ecee] flex items-center gap-1.5">
                        <input
                          type="text"
                          value={nicknameDraft}
                          onChange={(e) => setNicknameDraft(e.target.value)}
                          placeholder="Misal: Ayah, Ibu..."
                          maxLength={32}
                          aria-label="Nama panggilan akun"
                          className="flex-1 min-w-0 rounded-lg border border-[#b6dfe3] bg-white px-2.5 py-1 text-xs text-[#0b2d3d] focus:border-[#0d6873] focus:outline-none"
                        />
                        <button
                          type="button"
                          disabled={savingNickname}
                          onClick={() => void handleSaveNickname(acc.userId)}
                          className="rounded-lg bg-[#0d6873] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#0b5360] disabled:opacity-50 cursor-pointer"
                        >
                          {savingNickname ? '...' : 'Simpan'}
                        </button>
                        <button
                          type="button"
                          disabled={savingNickname}
                          onClick={() => setEditingNicknameId(null)}
                          className="rounded-lg border border-[#d7ecee] bg-white px-2 py-1 text-[11px] font-semibold text-[#526e7b] hover:bg-[#f5f9fa] cursor-pointer"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingNicknameId(acc.userId);
                            setNicknameDraft(acc.nickname ?? '');
                          }}
                          className="text-[11px] font-bold text-[#226b86] hover:text-[#0b4057] hover:underline cursor-pointer"
                        >
                          {acc.nickname ? 'Ubah nama panggilan' : 'Beri nama panggilan'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-[#edf3f5] mt-4">
            <button
              type="button"
              onClick={onAddGoogleAccount}
              className="w-full py-2.5 px-4 rounded-xl border border-dashed border-[#8cc5cc] text-[#0c5260] hover:bg-[#eaf6f7] font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>+ Tambahkan Akun Google</span>
            </button>
          </div>
        </section>
          </>
        )}

        {/* Tab 2: Profil Medis & Identitas Pasien (Span 12) */}
        {activeTab === 'profil' && (
          <div id="panel-profil" role="tabpanel" aria-labelledby="tab-profil" className="lg:col-span-12">
            <MedicalProfileSection />
          </div>
        )}

        {/* Tab 3: Preferensi Notifikasi (Span 6) + Telegram (Span 6) */}
        {activeTab === 'notifikasi' && (
          <div id="panel-notifikasi" role="tabpanel" aria-labelledby="tab-notifikasi" className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 flex">
              <NotificationPreferencesCard />
            </div>
            <div className="lg:col-span-6 flex">
              <TelegramReminderCard />
            </div>
          </div>
        )}

        {/* Tab 4: Aksesibilitas & Privasi */}
        {activeTab === 'privasi' && (
          <div id="panel-privasi" role="tabpanel" aria-labelledby="tab-privasi" className="lg:col-span-12 grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Card 4: Aksesibilitas & Tampilan (Span 6) */}
            <section
              id="aksesibilitas-privasi"
              aria-labelledby="accessibility-heading"
              className="settings-card lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between"
            >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-8 h-8 rounded-xl bg-[#eaf6f7] text-[#0d6873] flex items-center justify-center">
                <TuneIcon size={18} />
              </div>
              <h3 id="accessibility-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
                Aksesibilitas &amp; Tampilan
              </h3>
            </div>
            <p className="text-xs text-[#526e7b] mb-5 leading-relaxed">
              Pengaturan kenyamanan visual membaca hasil pemeriksaan awal, dirancang ramah untuk lansia.
            </p>

            <div className="space-y-3.5">
              <div className="settings-tile flex items-center justify-between gap-4 p-4">
                <div>
                  <h4 className="text-sm font-bold text-[#0b2d3d]">Mode Kontras Tinggi</h4>
                  <p className="text-xs text-[#526e7b] mt-0.5 leading-relaxed">
                    Mempertegas garis batas, teks hitam pekat, dan menghilangkan transparansi untuk kemudahan membaca.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={highContrast}
                  aria-label="Mode Kontras Tinggi"
                  onClick={onToggleHighContrast}
                  className={`w-12 h-7 shrink-0 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                    highContrast ? 'bg-[#0d6873]' : 'bg-[#cbd8df]'
                  }`}
                >
                  <span
                    className={`bg-white w-5 h-5 rounded-full shadow-sm transform transition-transform ${
                      highContrast ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="settings-tile flex items-center justify-between gap-4 p-4">
                <div>
                  <h4 className="text-sm font-bold text-[#0b2d3d]">Pengingat Jadwal Obat Suara</h4>
                  <p className="text-xs text-[#526e7b] mt-0.5 leading-relaxed">
                    Bunyikan notifikasi prioritas tinggi saat waktu minum obat dan perawatan luka tiba.
                  </p>
                </div>
                <span className="shrink-0 text-xs font-extrabold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  Aktif
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Card 5: Privasi & Hak Pasien UU PDP (Span 6) */}
        <section
          aria-labelledby="privacy-heading"
          className="settings-card lg:col-span-6 p-6 sm:p-7 flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2.5 mb-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                <HealthAndSafetyIcon size={18} />
              </div>
              <h3 id="privacy-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
                Hak Data Pasien &amp; UU PDP No. 27/2022
              </h3>
            </div>
            <p className="text-xs text-[#526e7b] mb-5 leading-relaxed">
              BantuSehat menjamin hak subjek data pasien: Anda berhak mengunduh, membawa, atau menghapus riwayat pemeriksaan medis Anda kapan pun.
            </p>

            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 space-y-3">
              <div className="flex items-start gap-2.5">
                <CheckCircleIcon size={17} className="text-emerald-700 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                  Data dikirim melalui HTTPS terenkripsi dan akses riwayat pasien dibatasi ketat berdasarkan akun yang terautentikasi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadCopy}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-900 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer active:scale-[0.99]"
              >
                {downloadSuccess ? (
                  <>
                    <CheckCircleIcon size={15} className="text-emerald-700" />
                    <span>Salinan Berhasil Disiapkan</span>
                  </>
                ) : (
                  <span>Unduh Salinan Rekam Medis (JSON)</span>
                )}
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-[#edf3f5] mt-5">
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="text-sm font-extrabold text-rose-900 flex items-center gap-1.5">
                    <AlertTriangleIcon size={15} className="text-rose-700 shrink-0" />
                    <span>Hapus Akun &amp; Data Permanen</span>
                  </h4>
                  <p className="mt-1 text-xs text-rose-800/90 leading-relaxed">
                    Menghapus akun, rekam medis, tautan QR SOAP aktif, dan salinan SOAP pasien di riwayat dokter dalam BantuSehat.
                  </p>
                </div>
              </div>

              {deleteError ? (
                <p role="alert" className="mt-2.5 text-xs font-semibold text-rose-900 bg-rose-100 px-3 py-1.5 rounded-lg">
                  {deleteError}
                </p>
              ) : null}

              {!showDeleteConfirm ? (
                <button
                  type="button"
                  onClick={() => setShowDeleteConfirm(true)}
                  className="mt-3 rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 transition-colors cursor-pointer"
                >
                  HAPUS AKUN
                </button>
              ) : (
                <div className="mt-3 pt-3 border-t border-rose-200 space-y-2.5">
                  <label className="block text-xs font-bold text-rose-900">
                    Ketik <code className="bg-rose-100 px-1.5 py-0.5 rounded">HAPUS AKUN</code> untuk konfirmasi:
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="HAPUS AKUN"
                      className="mt-1.5 w-full rounded-xl border border-rose-300 bg-white px-3 py-2 text-xs text-rose-950 focus:border-rose-600 focus:outline-none"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={deletingAccount || deleteConfirmText.trim() !== 'HAPUS AKUN'}
                      onClick={() => void handleDeleteAccount()}
                      className="rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                    >
                      {deletingAccount ? 'Menghapus...' : 'Konfirmasi Hapus Permanen'}
                    </button>
                    <button
                      type="button"
                      disabled={deletingAccount}
                      onClick={() => {
                        setShowDeleteConfirm(false);
                        setDeleteConfirmText('');
                        setDeleteError(null);
                      }}
                      className="rounded-xl border border-rose-300 bg-white px-3.5 py-2 text-xs font-bold text-rose-800 hover:bg-rose-50 cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
          </div>
        )}

        {/* Card 6: Informasi Klinis & Kebijakan (Span 12, Paritas ClinicalInfoScreen Mobile) */}
        <section
          aria-labelledby="clinical-info-heading"
          className="settings-card lg:col-span-12 p-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 id="clinical-info-heading" className="text-base font-extrabold text-[#0b2d3d] tracking-tight">
                Informasi Klinis, Panduan &amp; Kebijakan
              </h3>
              <p className="text-xs text-[#526e7b] mt-1">
                Rujukan standar Kemenkes RI (KMK 1186/2022), panduan penggunaan BantuSehat, kebijakan privasi UU PDP, dan batasan medis.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/panduan"
                className="inline-flex items-center min-h-10 px-4 py-2 rounded-xl bg-[#eaf6f7] hover:bg-[#d7ecee] border border-[#cce6ea] text-xs font-bold text-[#0c5260] transition-colors"
              >
                Panduan Pengguna
              </a>
              <a
                href="/privasi"
                className="inline-flex items-center min-h-10 px-4 py-2 rounded-xl bg-[#eaf6f7] hover:bg-[#d7ecee] border border-[#cce6ea] text-xs font-bold text-[#0c5260] transition-colors"
              >
                Kebijakan Privasi
              </a>
              <a
                href="/disclaimer-medis"
                className="inline-flex items-center min-h-10 px-4 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-900 transition-colors"
              >
                Disclaimer Medis
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

'use client';

import { useState } from 'react';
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

export interface SettingsScreenProps {
  initialAccount?: StoredAccountSession | null;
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
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [downloadSuccess, setDownloadSuccess] = useState(false);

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

  const [deleteError, setDeleteError] = useState<string | null>(null);
  const handleDownloadCopy = async () => {
    try {
      const { chat, screening } = await loadPatientDataCopy();
      const payload = { exported_at: new Date().toISOString(), patient: activeAccount ? { user_id: activeAccount.userId, email: activeAccount.email, display_name: activeAccount.displayName } : null, chat_history: chat, screening_history: screening };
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
    if (window.prompt('Ketik HAPUS AKUN untuk menghapus akun dan data medis secara permanen.') !== 'HAPUS AKUN') return;
    setDeleteError(null);
    try {
      await deletePatientAccount();
      await onDeleteAccount?.();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Penghapusan akun belum berhasil.');
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 py-8 space-y-8 animate-fade-in">
      {/* Header Halaman */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-700">
            <SettingsGearIcon size={16} />
            <span>Pengaturan Akun & Keamanan Medis</span>
          </div>
          <h1 className="text-3xl font-extrabold text-navy-800 tracking-tight mt-1">
            Profil & Multi-Akun Keluarga
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Kelola sesi keluarga, preferensi keterbacaan lansia, dan kepatuhan privasi UU PDP No. 27/2022.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onAddGoogleAccount}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white font-bold text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12.545,10.239v3.821h5.445c-0.712,2.315-2.647,3.972-5.445,3.972c-3.332,0-6.033-2.701-6.033-6.032s2.701-6.032,6.033-6.032c1.498,0,2.866,0.549,3.921,1.453l2.814-2.814C17.503,2.988,15.139,2,12.545,2C7.021,2,2.543,6.477,2.543,12s4.478,10,10.002,10c8.396,0,10.249-7.85,9.426-11.761H12.545z" />
            </svg>
            <span>+ Tambahkan Akun Google</span>
          </button>
        </div>
      </div>

      {/* Bento Grid 4 Kartu */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Card 1: Hero Profil Akun Aktif (Span 8) */}
        <section
          aria-labelledby="active-profile-heading"
          className="lg:col-span-8 bg-white/80 backdrop-blur-xl border border-sky-100 rounded-3xl p-6 sm:p-8 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-6">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-xs font-bold text-emerald-800 uppercase tracking-wider">
                  Sesi Pasien Aktif
                </span>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-sky-50 text-sky-700 font-semibold border border-sky-200">
                Penyedia: {activeAccount?.provider === 'google' ? 'Google Workspace / OAuth' : 'Email Terverifikasi'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6">
              <div className="relative">
                {activeAccount?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activeAccount.avatarUrl}
                    alt={activeAccount.displayName || 'Avatar Pasien'}
                    className="w-20 h-20 rounded-2xl object-cover ring-2 ring-sky-200 shadow-sm"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-2xl bg-sky-100 text-sky-800 flex items-center justify-center font-black text-2xl ring-2 ring-sky-200">
                    {activeAccount?.displayName ? activeAccount.displayName.charAt(0).toUpperCase() : 'P'}
                  </div>
                )}
                <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center text-xs shadow-xs" title="Terverifikasi">
                  ✓
                </div>
              </div>

              <div className="space-y-1.5 flex-1 min-w-0">
                <h2 id="active-profile-heading" className="text-2xl font-black text-navy-800 tracking-tight truncate">
                  {activeAccount?.nickname || activeAccount?.displayName || 'Pengguna Pasien'}
                </h2>
                <p className="text-sm font-semibold text-slate-600 truncate">
                  {activeAccount?.email || 'pasien@bantusehat.id'}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-md">
                    NIK: 3201************
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                    Ringkasan Kesehatan: Pratinjau
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs font-semibold text-slate-500">
            <span>UUID Sesi: <code className="text-navy-800 font-mono text-[11px]">{activeAccount?.userId || 'session-active'}</code></span>
            <span>Aktivitas Terakhir: {activeAccount?.lastActiveAt ? new Date(activeAccount.lastActiveAt).toLocaleString('id-ID') : 'Baru saja'}</span>
          </div>
        </section>

        {/* Card 2: Multi-Account Switcher Vault (Span 4) */}
        <section
          aria-labelledby="vault-heading"
          className="lg:col-span-4 bg-white/80 backdrop-blur-xl border border-sky-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 id="vault-heading" className="text-base font-bold text-navy-800">
                Beralih Akun Cepat
              </h3>
              <span className="text-xs font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-full">
                {accounts.length} / 5 Akun
              </span>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Beralih antar akun yang tersimpan di perangkat ini. Riwayat medis pada server diakses sesuai sesi akun yang aktif.
            </p>
            {switchError && (
              <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {switchError}
              </p>
            )}

            {/* List Akun */}
            <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
              {accounts.map((acc) => {
                const isActive = acc.userId === activeAccount?.userId;
                const isSwitching = switchingId === acc.userId;

                return (
                  <div
                    key={acc.userId}
                    className={`flex items-center justify-between p-3 rounded-2xl border transition-all ${
                      isActive
                        ? 'bg-sky-50/70 border-sky-300 ring-1 ring-sky-200'
                        : 'bg-white border-slate-200/80 hover:border-sky-200 hover:bg-slate-50/70'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 pr-2">
                      <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-800 flex items-center justify-center font-bold text-xs shrink-0">
                        {acc.avatarUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={acc.avatarUrl} alt="" className="w-full h-full rounded-xl object-cover" />
                        ) : (
                          acc.displayName.charAt(0).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy-800 truncate">
                          {acc.nickname || acc.displayName}
                        </p>
                        <p className="text-[11px] text-slate-500 truncate">
                          {acc.email}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const nickname = window.prompt('Nama panggilan akun, misalnya Ayah: ', acc.nickname ?? '');
                          if (nickname !== null) onSetAccountNickname?.(acc.userId, nickname.trim().slice(0, 32));
                        }}
                        className="min-h-10 rounded-lg px-2.5 py-1 text-xs font-semibold text-navy-700 hover:bg-sky-50"
                      >
                        {acc.nickname ? 'Ubah nama' : 'Beri nama'}
                      </button>
                      {isActive ? (
                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-lg border border-emerald-200">
                          Sedang Digunakan
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={isSwitching}
                            onClick={() => handleSwitch(acc.userId)}
                            className="text-xs font-bold text-sky-700 hover:text-sky-800 bg-sky-50 hover:bg-sky-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            {isSwitching ? '...' : 'Beralih'}
                          </button>
                          {onRemoveAccount ? (
                            <button
                              type="button"
                              onClick={() => onRemoveAccount(acc.userId)}
                              title="Hapus akun dari perangkat ini"
                              aria-label={`Hapus ${acc.nickname || acc.displayName}`}
                              className="text-slate-400 hover:text-rose-600 p-1 rounded-lg transition-colors cursor-pointer"
                            >
                              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M18 6 6 18M6 6l12 12" /></svg>
                            </button>
                          ) : null}
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-4">
            <button
              type="button"
              onClick={onAddGoogleAccount}
              className="w-full py-2.5 px-4 rounded-xl border border-dashed border-sky-300 text-sky-700 hover:bg-sky-50 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>+ Tambahkan Akun Google</span>
            </button>
          </div>
        </section>

        {/* Card 3: Aksesibilitas & Tampilan (Span 6) */}
        <section
          aria-labelledby="accessibility-heading"
          className="lg:col-span-6 bg-white/80 backdrop-blur-xl border border-sky-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2 mb-2">
              <TuneIcon size={18} className="text-sky-600" />
              <h3 id="accessibility-heading" className="text-base font-bold text-navy-800">
                Aksesibilitas & Tampilan
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              Pengaturan kenyamanan visual membaca hasil pemeriksaan awal, dirancang ramah untuk lansia.
            </p>

            <div className="space-y-4">
              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50/70 border border-slate-200/70">
                <div>
                  <h4 className="text-sm font-bold text-navy-800">Mode Kontras Tinggi</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Mempertegas garis bezel, teks hitam pekat, dan menghilangkan transparansi untuk kemudahan lansia.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={highContrast}
                  onClick={onToggleHighContrast}
                  className={`w-12 h-7 flex items-center rounded-full p-1 transition-colors cursor-pointer ${
                    highContrast ? 'bg-sky-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`bg-white w-5 h-5 rounded-full shadow-md transform transition-transform ${
                      highContrast ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-slate-50/70 border border-slate-200/70">
                <div>
                  <h4 className="text-sm font-bold text-navy-800">Pengingat Jadwal Obat Suara</h4>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Bunyikan notifikasi prioritas tinggi saat waktu minum obat dan perawatan luka tiba.
                  </p>
                </div>
                <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-1 rounded-md border border-emerald-200">
                  Aktif
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Card 4: Privasi & Hak Pasien UU PDP (Span 6) */}
        <section
          aria-labelledby="privacy-heading"
          className="lg:col-span-6 bg-white/80 backdrop-blur-xl border border-sky-100 rounded-3xl p-6 shadow-sm flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center gap-2 mb-2">
              <HealthAndSafetyIcon size={18} className="text-emerald-700" />
              <h3 id="privacy-heading" className="text-base font-bold text-navy-800">
                Hak Data Pasien & UU PDP No. 27/2022
              </h3>
            </div>
            <p className="text-xs text-slate-500 mb-6">
              HEALTY menjamin hak subjek data pasien: Anda berhak mengunduh, membawa, atau menghapus riwayat pemeriksaan medis Anda kapan pun.
            </p>

            <div className="p-4 rounded-2xl bg-emerald-50/50 border border-emerald-200 space-y-3">
              <div className="flex items-start gap-3">
                <CheckCircleIcon size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                <p className="text-xs text-emerald-950 font-medium leading-relaxed">
                  Data dikirim melalui HTTPS dan akses riwayat pasien dibatasi berdasarkan akun yang terautentikasi.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadCopy}
                className="w-full py-2.5 px-4 rounded-xl bg-white border border-emerald-300 hover:bg-emerald-50 text-emerald-800 font-bold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-2xs"
              >
                <span>{downloadSuccess ? '✓ Salinan Berhasil Disiapkan' : 'Unduh Salinan Rekam Medis (JSON & PDF)'}</span>
              </button>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 mt-6 flex flex-wrap items-center justify-between gap-3">
            <div className="w-full rounded-2xl border border-rose-200 bg-rose-50 p-4">
              <h4 className="text-sm font-bold text-rose-800">Hapus Akun &amp; Data</h4>
              <p className="mt-1 text-xs text-rose-700">Penghapusan permanen mencakup akun, rekam medis, seluruh tautan QR SOAP aktif, dan salinan SOAP pasien ini yang sudah tersimpan di riwayat dokter dalam HEALTY.</p>
              {deleteError ? <p role="alert" className="mt-2 text-xs font-semibold text-rose-800">{deleteError}</p> : null}
              <button type="button" onClick={handleDeleteAccount} className="mt-3 rounded-xl bg-rose-700 px-4 py-2 text-xs font-bold text-white hover:bg-rose-800">HAPUS AKUN</button>
            </div>
            {onLogout ? (
              <button
                type="button"
                onClick={onLogout}
                className="text-xs font-bold text-slate-600 hover:text-slate-800 hover:underline cursor-pointer"
              >
                Keluar dari Akun Ini
              </button>
            ) : null}
            {onLogoutAll ? (
              <button
                type="button"
                onClick={onLogoutAll}
                className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer"
              >
                Keluar dari Semua Akun di Perangkat
              </button>
            ) : null}
          </div>
        </section>

        <MedicalProfileSection />

        {/* Card 5: Preferensi Notifikasi Sistem vs Telegram & Analisa Fitur (Span 12) */}
        <NotificationPreferencesCard />

        {/* Card 6: Koneksi & Pengingat Telegram (Span 12) */}
        <TelegramReminderCard />

        {/* Card 6: Informasi Klinis & Kebijakan (Span 12, Paritas ClinicalInfoScreen Mobile) */}
        <section
          aria-labelledby="clinical-info-heading"
          className="lg:col-span-12 bg-white/80 backdrop-blur-xl border border-sky-100 rounded-3xl p-6 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 id="clinical-info-heading" className="text-base font-bold text-navy-800">
                Informasi Klinis, Panduan &amp; Kebijakan
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Rujukan standar Kemenkes RI (KMK 1186/2022), panduan penggunaan BantuSehat, kebijakan privasi UU PDP, dan batasan medis.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <a
                href="/panduan"
                className="inline-flex items-center min-h-10 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-sky-800 transition-colors"
              >
                Panduan Pengguna
              </a>
              <a
                href="/privasi"
                className="inline-flex items-center min-h-10 px-3.5 py-2 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200 text-xs font-bold text-sky-800 transition-colors"
              >
                Kebijakan Privasi
              </a>
              <a
                href="/disclaimer-medis"
                className="inline-flex items-center min-h-10 px-3.5 py-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-xs font-bold text-amber-900 transition-colors"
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

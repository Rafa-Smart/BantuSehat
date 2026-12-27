'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { AccountFormHeading } from './account-form-heading';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { completePasswordReset } from '@/composition/password-reset';
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT_MESSAGE } from '@/domain/entities/password-policy';

export interface ResetPasswordFormProps {
  className?: string;
  onSuccess?: () => void;
}

/** Token pemulihan ada di fragmen (#access_token=...&type=recovery) tautan email; dibaca lalu dihapus dari URL. */
function readRecoveryToken(): string {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const token = params.get('type') === 'recovery' ? params.get('access_token') ?? '' : '';
  if (window.location.hash) window.history.replaceState(null, '', window.location.pathname);
  return token;
}

async function submitPasswordReset(
  e: React.FormEvent,
  token: string,
  newPassword: string,
  confirmPassword: string,
  isLoading: boolean,
  setIsLoading: (v: boolean) => void,
  setError: (v: string | null) => void,
  setNotice: (v: string | null) => void,
  onSuccess?: () => void,
) {
  e.preventDefault();
  if (isLoading) return;
  if (!token) { setError('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.'); return; }
  if (newPassword.length < PASSWORD_MIN_LENGTH) { setError(PASSWORD_TOO_SHORT_MESSAGE); return; }
  if (newPassword !== confirmPassword) { setError('Konfirmasi kata sandi tidak cocok.'); return; }
  setIsLoading(true);
  setError(null);
  setNotice(null);
  try {
    await completePasswordReset(token, newPassword);
    setNotice('Kata sandi berhasil diperbarui. Silakan masuk kembali dengan kata sandi baru Anda.');
    if (onSuccess) onSuccess();
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi. Coba minta tautan pemulihan baru.');
  } finally {
    setIsLoading(false);
  }
}

export function ResetPasswordForm({
  className = '',
  onSuccess,
}: ResetPasswordFormProps) {
  const tokenRef = useRef('');
  useEffect(() => { tokenRef.current = readRecoveryToken(); }, []);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) =>
    void submitPasswordReset(e, tokenRef.current, newPassword, confirmPassword, isLoading, setIsLoading, setError, setNotice, onSuccess);

  return (
    <div className={`w-full max-w-md mx-auto space-y-6 ${className}`}>
      <AccountFormHeading title="Atur Ulang Kata Sandi" description="Buat kata sandi baru untuk akun BantuSehat Anda." />

      {/* Notice Banner */}
      {notice ? (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 leading-relaxed font-medium">
          {notice}
        </div>
      ) : null}

      {/* Error Alert */}
      {error ? (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 leading-relaxed font-semibold flex items-start gap-2"
        >
          <span className="shrink-0 font-bold">⚠️</span>
          <span>{error}</span>
        </div>
      ) : null}

      {/* Form Input */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* New Password */}
        <div className="space-y-1.5 text-left">
          <label
            htmlFor="new-password-input"
            className="block text-xs font-bold text-navy-800 uppercase tracking-wide"
          >
            Kata Sandi Baru
          </label>
          <div className="relative">
            <input
              id="new-password-input"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={newPassword}
              disabled={isLoading}
              onChange={(e) => {
                setNewPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder={`Minimal ${PASSWORD_MIN_LENGTH} karakter`}
              className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-colors disabled:opacity-50 pr-12"
            />
            <button
              type="button"
              aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800 p-1 text-xs font-bold cursor-pointer"
            >
              {showPassword ? 'Tutup' : 'Lihat'}
            </button>
          </div>
        </div>

        {/* Confirm Password */}
        <div className="space-y-1.5 text-left">
          <label
            htmlFor="confirm-password-input"
            className="block text-xs font-bold text-navy-800 uppercase tracking-wide"
          >
            Konfirmasi Kata Sandi Baru
          </label>
          <input
            id="confirm-password-input"
            type={showPassword ? 'text' : 'password'}
            required
            autoComplete="new-password"
            value={confirmPassword}
            disabled={isLoading}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Ketik ulang kata sandi baru"
            className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-colors disabled:opacity-50"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-[0_12px_28px_rgba(19,73,92,0.10)] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
        >
          {isLoading ? (
            <>
              <BusySkeleton />
              <span>Memproses...</span>
            </>
          ) : (
            <span>Simpan Kata Sandi Baru</span>
          )}
        </button>
      </form>

      {/* Back to Login Link */}
      <div className="pt-2 text-center text-xs">
        <Link
          href="/masuk"
          className="font-bold text-sky-600 hover:text-sky-800 hover:underline"
        >
          Kembali ke Halaman Masuk
        </Link>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SpinnerIcon } from '../components/icons';

export interface ResetPasswordFormProps {
  className?: string;
  onSuccess?: () => void;
}

async function submitPasswordReset(
  e: React.FormEvent,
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
  if (newPassword.length < 6) { setError('Kata sandi baru harus minimal 6 karakter.'); return; }
  if (newPassword !== confirmPassword) { setError('Konfirmasi kata sandi tidak cocok.'); return; }
  setIsLoading(true);
  setError(null);
  setNotice(null);
  try {
    setNotice('Kata sandi berhasil diperbarui. Silakan masuk kembali dengan kata sandi baru Anda.');
    if (onSuccess) onSuccess();
  } catch {
    setError('Gagal memperbarui kata sandi. Coba minta tautan pemulihan baru.');
  } finally {
    setIsLoading(false);
  }
}

export function ResetPasswordForm({
  className = '',
  onSuccess,
}: ResetPasswordFormProps) {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) =>
    void submitPasswordReset(e, newPassword, confirmPassword, isLoading, setIsLoading, setError, setNotice, onSuccess);

  return (
    <div className={`w-full max-w-md mx-auto space-y-6 ${className}`}>
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy-700 to-navy-800 text-white font-black text-2xl flex items-center justify-center mx-auto shadow-[0_12px_28px_rgba(19,73,92,0.10)]">
          H
        </div>
        <p className="text-xs font-bold tracking-widest text-sky-700 uppercase">
          BantuSehat
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight">
          Atur Ulang Kata Sandi
        </h1>
        <p className="text-xs sm:text-sm text-text-body font-normal max-w-xs mx-auto">
          Masukkan kata sandi baru yang aman untuk akun Anda.
        </p>
      </div>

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
              placeholder="Minimal 6 karakter"
              className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all disabled:opacity-50 pr-12"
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
            className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all disabled:opacity-50"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-4 rounded-full bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-[0_12px_28px_rgba(19,73,92,0.10)] transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
        >
          {isLoading ? (
            <>
              <SpinnerIcon size={18} />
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

'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { AccountFormHeading } from './account-form-heading';

import Link from 'next/link';
import { PASSWORD_MIN_LENGTH } from '@/domain/entities/password-policy';
import { INVALID_LINK_MESSAGE, useResetPasswordForm } from './use-reset-password-form';

export interface ResetPasswordFormProps {
  className?: string;
  onSuccess?: () => void;
}

export function ResetPasswordForm({
  className = '',
  onSuccess,
}: ResetPasswordFormProps) {
  const f = useResetPasswordForm(onSuccess);

  return (
    <div className={`w-full max-w-md mx-auto space-y-6 ${className}`}>
      <AccountFormHeading title="Atur Ulang Kata Sandi" description="Buat kata sandi baru untuk akun BantuSehat Anda." />

      {/* Notice Banner */}
      {f.notice ? (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-xs text-emerald-900 leading-relaxed font-medium">
          {f.notice}
        </div>
      ) : null}

      {/* Error Alert */}
      {f.error ? (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 leading-relaxed font-semibold flex items-start gap-2"
        >
          <span className="shrink-0 font-bold">⚠️</span>
          <span>{f.error}</span>
        </div>
      ) : null}

      {/* Langkah 1: tukar token_hash hanya saat pengguna sendiri menekan tombol (lihat use-reset-password-form.ts) */}
      {!f.accessToken && !f.notice ? (
        f.tokenHash ? (
          <button
            type="button"
            onClick={() => void f.handleContinue()}
            disabled={f.isVerifying}
            className="w-full py-3.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-[0_12px_28px_rgba(19,73,92,0.10)] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {f.isVerifying ? (
              <>
                <BusySkeleton />
                <span>Memeriksa tautan...</span>
              </>
            ) : (
              <span>Lanjutkan Atur Ulang Sandi</span>
            )}
          </button>
        ) : f.checkedUrl && !f.error ? (
          <div
            role="alert"
            className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 leading-relaxed font-semibold flex items-start gap-2"
          >
            <span className="shrink-0 font-bold">⚠️</span>
            <span>{INVALID_LINK_MESSAGE}</span>
          </div>
        ) : null
      ) : null}

      {/* Langkah 2: form sandi baru, hanya setelah token ditukar */}
      {f.accessToken ? (
        <form onSubmit={(e) => void f.handleSubmit(e)} className="space-y-4">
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
                type={f.showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                value={f.newPassword}
                disabled={f.isLoading}
                onChange={(e) => {
                  f.setNewPassword(e.target.value);
                  if (f.error) f.setError(null);
                }}
                placeholder={`Minimal ${PASSWORD_MIN_LENGTH} karakter`}
                className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-colors disabled:opacity-50 pr-12"
              />
              <button
                type="button"
                aria-label={f.showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                onClick={() => f.setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800 p-1 text-xs font-bold cursor-pointer"
              >
                {f.showPassword ? 'Tutup' : 'Lihat'}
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
              type={f.showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={f.confirmPassword}
              disabled={f.isLoading}
              onChange={(e) => {
                f.setConfirmPassword(e.target.value);
                if (f.error) f.setError(null);
              }}
              placeholder="Ketik ulang kata sandi baru"
              className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-colors disabled:opacity-50"
            />
          </div>

          <button
            type="submit"
            disabled={f.isLoading}
            className="w-full py-3.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-[0_12px_28px_rgba(19,73,92,0.10)] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
          >
            {f.isLoading ? (
              <>
                <BusySkeleton />
                <span>Memproses...</span>
              </>
            ) : (
              <span>Simpan Kata Sandi Baru</span>
            )}
          </button>
        </form>
      ) : null}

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

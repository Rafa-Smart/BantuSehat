'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import { AccountFormHeading } from './account-form-heading';

import Link from 'next/link';
import { useState } from 'react';
import { requestPasswordRecovery } from '@/composition/account';
import { CooldownDialog } from '@/presentation/security/cooldown-dialog';
import { useCooldownGuard } from '@/presentation/security/use-cooldown-guard';

export interface RecoverPasswordFormProps {
  className?: string;
  onSuccess?: () => void;
}

export function RecoverPasswordForm({
  className = '',
  onSuccess,
}: RecoverPasswordFormProps) {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cooldown = useCooldownGuard('recover');

  const isValidEmail = (val: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    if (!cooldown.guard()) return;

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Masukkan alamat email yang valid untuk meminta tautan pemulihan.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      await requestPasswordRecovery(trimmedEmail);
      setNotice(
        'Jika email terdaftar, instruksi pemulihan telah dikirim. Periksa kotak masuk dan folder spam Anda.',
      );
      if (onSuccess) onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menghubungi server. Periksa koneksi internet Anda.';
      setError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`w-full max-w-md mx-auto space-y-6 ${className}`}>
      <CooldownDialog waitMs={cooldown.waitMs} onClose={cooldown.dismiss} />
      <AccountFormHeading title="Pemulihan Kata Sandi" description="Masukkan alamat email untuk menerima tautan pemulihan akun BantuSehat." />

      {/* Notice Banner */}
      {notice ? (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed font-medium">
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
        <div className="space-y-1.5 text-left">
          <label
            htmlFor="recover-email-input"
            className="block text-xs font-bold text-navy-800 uppercase tracking-wide"
          >
            Alamat Email
          </label>
          <input
            id="recover-email-input"
            type="email"
            required
            autoComplete="email"
            value={email}
            disabled={isLoading}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="nama@email.com"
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
            <span>Kirim Tautan Pemulihan</span>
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

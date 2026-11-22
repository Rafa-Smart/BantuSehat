'use client';

import Link from 'next/link';
import { useState } from 'react';
import { SpinnerIcon } from '../components/icons';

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

  const isValidEmail = (val: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Masukkan alamat email yang valid untuk meminta tautan pemulihan.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch('/api/auth/recover', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
        },
        body: JSON.stringify({ email: trimmedEmail }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        setError(data.detail || data.message || 'Permintaan pemulihan belum berhasil. Coba lagi nanti.');
        return;
      }

      setNotice(
        'Jika email terdaftar, instruksi pemulihan telah dikirim. Periksa kotak masuk dan folder spam Anda.',
      );
      if (onSuccess) onSuccess();
    } catch {
      setError('Gagal menghubungi server. Periksa koneksi internet Anda.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={`w-full max-w-md mx-auto space-y-6 ${className}`}>
      {/* Brand Header */}
      <div className="text-center space-y-2">
        <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-navy-700 to-navy-800 text-white font-black text-2xl flex items-center justify-center mx-auto shadow-md">
          H
        </div>
        <p className="text-xs font-bold tracking-widest text-sky-700 uppercase">
          HEALTY
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight">
          Pemulihan Kata Sandi
        </h1>
        <p className="text-xs sm:text-sm text-text-body font-normal max-w-xs mx-auto">
          Masukkan alamat email Anda untuk menerima instruksi pemulihan kata sandi akun HEALTY.
        </p>
      </div>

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
            className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all disabled:opacity-50"
          />
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3.5 px-4 rounded-xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
        >
          {isLoading ? (
            <>
              <SpinnerIcon size={18} />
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

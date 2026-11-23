'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { signInWithEmail, signUpWithEmail } from '@/data/auth/auth-client';
import { PatientConsentRepositoryImpl } from '@/data/patient-consent/patient-consent-repository-impl';
import { SpinnerIcon } from '../components/icons';

export interface LoginFormProps {
  initialMode?: 'login' | 'register';
  initialNotice?: string;
  redirectTo?: string;
  onSuccess?: () => void;
  className?: string;
}

export function LoginForm({
  initialMode = 'login',
  initialNotice,
  redirectTo = '/app',
  onSuccess,
  className = '',
}: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);

  const isValidEmail = (val: string) =>
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) {
      setError('Masukkan alamat email yang valid.');
      return;
    }

    if (password.length < 6) {
      setError('Kata sandi harus minimal 6 karakter.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === 'login') {
        await signInWithEmail(trimmedEmail, password);
        if (onSuccess) {
          onSuccess();
        } else {
          try {
            const consentRepo = new PatientConsentRepositoryImpl();
            const consentStatus = await consentRepo.getStatus();
            if (consentStatus.accepted) {
              if (typeof window !== 'undefined') {
                window.location.assign(redirectTo);
              } else {
                router.push(redirectTo);
              }
              return;
            }
          } catch {
            // fallback
          }
          if (typeof window !== 'undefined') {
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign(`/consent?redirect=${encodeURIComponent(redirectTo)}`);
          } else {
            router.push(`/consent?redirect=${encodeURIComponent(redirectTo)}`);
          }
        }
      } else {
        const result = await signUpWithEmail(trimmedEmail, password);
        if (result.signedIn) {
          if (onSuccess) {
            onSuccess();
          } else {
            if (typeof window !== 'undefined') {
              // eslint-disable-next-line @next/next/no-location-assign-relative-destination
              window.location.assign(`/consent?redirect=${encodeURIComponent(redirectTo)}`);
            } else {
              router.push(`/consent?redirect=${encodeURIComponent(redirectTo)}`);
            }
          }
        } else {
          setNotice(
            result.message ||
              'Pendaftaran berhasil diproses. Instruksi konfirmasi telah dikirim ke email Anda. Silakan periksa kotak masuk atau spam.',
          );
          setMode('login');
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses permintaan.';
      setError(msg);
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
          {mode === 'login' ? 'Selamat datang kembali' : 'Buat akun Anda'}
        </h1>
        <p className="text-xs sm:text-sm text-text-body font-normal max-w-xs mx-auto">
          {mode === 'login'
            ? 'Masuk untuk mengakses konsultasi triase klinis dan rekam medis digital.'
            : 'Daftar untuk memulai konsultasi triase klinis dan rekam medis aman.'}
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
        {/* Email Field */}
        <div className="space-y-1.5 text-left">
          <label
            htmlFor="email-input"
            className="block text-xs font-bold text-navy-800 uppercase tracking-wide"
          >
            Alamat Email
          </label>
          <input
            id="email-input"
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

        {/* Password Field */}
        <div className="space-y-1.5 text-left">
          <div className="flex items-center justify-between">
            <label
              htmlFor="password-input"
              className="block text-xs font-bold text-navy-800 uppercase tracking-wide"
            >
              Kata Sandi
            </label>
            {mode === 'login' ? (
              <Link
                href="/lupa-sandi"
                className="text-xs font-semibold text-sky-600 hover:text-sky-800 hover:underline"
              >
                Lupa kata sandi?
              </Link>
            ) : null}
          </div>
          <div className="relative">
            <input
              id="password-input"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              disabled={isLoading}
              onChange={(e) => {
                setPassword(e.target.value);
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

        {/* Submit CTA */}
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
            <span>{mode === 'login' ? 'Masuk ke Akun' : 'Daftar Akun Baru'}</span>
          )}
        </button>
      </form>

      {/* Mode Switcher */}
      <div className="pt-2 text-center text-xs text-text-body">
        {mode === 'login' ? (
          <p>
            Belum punya akun?{' '}
            <Link
              href="/daftar"
              onClick={(e) => {
                // If on same page without full navigation
                if (initialMode) {
                  e.preventDefault();
                  setMode('register');
                  setError(null);
                }
              }}
              className="font-bold text-sky-600 hover:text-sky-800 hover:underline"
            >
              Belum punya akun? Daftar di sini
            </Link>
          </p>
        ) : (
          <p>
            Sudah punya akun?{' '}
            <Link
              href="/masuk"
              onClick={(e) => {
                if (initialMode) {
                  e.preventDefault();
                  setMode('login');
                  setError(null);
                }
              }}
              className="font-bold text-sky-600 hover:text-sky-800 hover:underline"
            >
              Sudah punya akun? Masuk di sini
            </Link>
          </p>
        )}
      </div>

      {/* Emergency SOS Bypass */}
      <div className="pt-4 border-t border-slate-200/80 text-center">
        <Link
          href="/sos"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 hover:text-rose-700 hover:underline"
        >
          <span>🚨</span>
          <span>Darurat Medis? Panggil 119</span>
        </Link>
      </div>
    </div>
  );
}

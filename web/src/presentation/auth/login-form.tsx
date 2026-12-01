'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  buildGoogleOAuthUrl,
  signInWithEmail,
  signUpWithEmail,
} from '@/data/auth/auth-client';
import { PatientConsentRepositoryImpl } from '@/data/patient-consent/patient-consent-repository-impl';
import {
  communityRequest,
  resolveRoleLandingPath,
  writeCachedMemberRole,
  type CommunityMember,
} from '@/data/community/community-api';
import { SpinnerIcon } from '../components/icons';
import { UiGlyph } from '../components/ui-glyph';
import { BinoMascot } from '../components/bino-mascot';

export interface LoginFormProps {
  initialMode?: 'login' | 'register';
  initialRole?: 'patient' | 'doctor';
  initialNotice?: string;
  redirectTo?: string;
  onSuccess?: () => void;
  className?: string;
}

export function LoginForm({
  initialMode = 'login',
  initialRole = 'patient',
  initialNotice,
  redirectTo = '/app',
  onSuccess,
  className = '',
}: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [registerRole, setRegisterRole] = useState<'patient' | 'doctor'>(initialRole);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('peran') !== 'dokter') return;
    const frame = window.requestAnimationFrame(() => setRegisterRole('doctor'));
    return () => window.cancelAnimationFrame(frame);
  }, []);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);

  const effectiveRegisterRedirect =
    redirectTo === '/app' && registerRole === 'doctor' ? '/app/dokter?onboarding=1' : redirectTo;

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
          let targetPath = redirectTo;
          if (redirectTo === '/app') {
            try {
              const member = await communityRequest<CommunityMember>('/me');
              writeCachedMemberRole(member.role);
              targetPath = resolveRoleLandingPath(member.role);
            } catch {
              targetPath = '/app';
            }
          }
          try {
            const consentRepo = new PatientConsentRepositoryImpl();
            const consentStatus = await consentRepo.getStatus();
            if (consentStatus.accepted) {
              if (typeof window !== 'undefined') {
                window.location.assign(targetPath);
              } else {
                router.push(targetPath);
              }
              return;
            }
          } catch {
            // fallback
          }
          if (typeof window !== 'undefined') {
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign(`/consent?redirect=${encodeURIComponent(targetPath)}`);
          } else {
            router.push(`/consent?redirect=${encodeURIComponent(targetPath)}`);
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
              window.location.assign(
                `/consent?redirect=${encodeURIComponent(effectiveRegisterRedirect)}`,
              );
            } else {
              router.push(`/consent?redirect=${encodeURIComponent(effectiveRegisterRedirect)}`);
            }
          }
        } else {
          setNotice(
            registerRole === 'doctor'
              ? 'Pendaftaran akun dokter berhasil. Konfirmasi email Anda lalu masuk untuk melengkapi verifikasi STR/SIP di Dashboard Dokter.'
              : result.message ||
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
        <div className="mx-auto flex h-24 w-24 items-end justify-center rounded-[28px] bg-sky-100/80 ring-1 ring-white/90">
          <BinoMascot pose="waving" className="h-[90px] w-auto" sizes="90px" />
        </div>
        <p className="text-xs font-bold tracking-widest text-sky-700 uppercase">
          BantuSehat
        </p>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-800 tracking-tight">
          {mode === 'login' ? 'Selamat datang kembali' : 'Buat akun Anda'}
        </h1>
        <p className="text-xs sm:text-sm text-text-body font-normal max-w-xs mx-auto">
          {mode === 'login'
            ? 'Masuk untuk melanjutkan ke ruang kesehatan Anda.'
            : registerRole === 'doctor'
              ? 'Daftar akun untuk mengajukan verifikasi dokter dan membuka jadwal konsultasi.'
              : 'Buat akun untuk menyimpan informasi kesehatan Anda dalam satu tempat.'}
        </p>
      </div>

      {mode === 'register' && (
        <div className="grid grid-cols-2 gap-2 rounded-2xl bg-sky-50 p-1.5" role="group" aria-label="Pilih peran pendaftaran">
          <button
            type="button"
            onClick={() => setRegisterRole('patient')}
            aria-pressed={registerRole === 'patient'}
            className={`rounded-xl py-2.5 text-xs font-bold transition ${
              registerRole === 'patient'
                ? 'bg-white text-navy-900 shadow-xs'
                : 'text-text-muted hover:text-navy-800'
            }`}
          >
            Pasien / Umum
          </button>
          <button
            type="button"
            onClick={() => setRegisterRole('doctor')}
            aria-pressed={registerRole === 'doctor'}
            className={`rounded-xl py-2.5 text-xs font-bold transition ${
              registerRole === 'doctor'
                ? 'bg-navy-900 text-white shadow-xs'
                : 'text-text-muted hover:text-navy-800'
            }`}
          >
            Dokter / Tenaga Medis
          </button>
        </div>
      )}

      {/* Google OAuth Button */}
      <button
        type="button"
        disabled={isLoading}
        onClick={() => {
          if (typeof window !== 'undefined') {
            window.location.href = buildGoogleOAuthUrl(
              mode === 'register' ? effectiveRegisterRedirect : redirectTo,
            );
          }
        }}
        className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-navy-800 font-bold text-sm shadow-xs transition-all duration-300 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50"
      >
        <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
        <span>Masuk dengan Google</span>
      </button>

      {/* Divider */}
      <div className="flex items-center my-3">
        <div className="flex-1 border-t border-slate-200"></div>
        <span className="px-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
          atau dengan email
        </span>
        <div className="flex-1 border-t border-slate-200"></div>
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
          className="w-full py-3.5 px-4 rounded-2xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-[0_12px_28px_rgba(19,73,92,0.13)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2"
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

      {/* Bino Introduction Shortcut & Emergency SOS Bypass */}
      <div className="pt-4 border-t border-slate-200/80 flex flex-col items-center gap-2.5 text-center">
        <Link
          href="/perkenalan"
          className="text-xs font-bold text-sky-700 hover:text-sky-900 hover:underline"
        >
          Baru di sini? Kenalan dengan Bino dulu →
        </Link>
        <Link
          href="/sos"
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 hover:text-rose-700 hover:underline"
        >
          <UiGlyph name="emergency" size={16} />
          <span>Darurat Medis? Panggil 119</span>
        </Link>
      </div>
    </div>
  );
}

'use client';

import { BusySkeleton } from '@/presentation/components/loading-skeleton';
import Link from 'next/link';
import { PASSWORD_MIN_LENGTH } from '@/domain/entities/password-policy';
import { UiGlyph } from '../components/ui-glyph';
import { AccountFormHeading } from './account-form-heading';
import { GOOGLE_SIGNIN_ENABLED } from '@/core/config/google-signin';
import { GoogleDemoNotice } from './google-demo-notice';
import type { LoginMode, LoginRole } from './use-login-form';

export function LoginBrandHeader({ mode, registerRole }: { mode: LoginMode; registerRole: LoginRole }) {
  const isDoctor = registerRole === 'doctor';
  const title = mode === 'login' ? 'Selamat datang kembali' : 'Buat akun Anda';
  const description = mode === 'login'
    ? isDoctor ? 'Masuk untuk membuka portal dokter dan jadwal konsultasi.' : 'Masuk untuk membuka ruang kesehatan Anda.'
    : isDoctor ? 'Daftar untuk mengajukan verifikasi dan membuka jadwal konsultasi dokter.' : 'Buat akun untuk menyimpan informasi kesehatan Anda.';

  return <AccountFormHeading title={title} description={description} />;
}

export function LoginRolePicker({ mode, registerRole, onSelect }: { mode: LoginMode; registerRole: LoginRole; onSelect: (r: LoginRole) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2 rounded-2xl bg-sky-50 p-1.5" role="group" aria-label={mode === 'login' ? 'Pilih peran masuk' : 'Pilih peran pendaftaran'}>
      <button type="button" onClick={() => onSelect('patient')} aria-pressed={registerRole === 'patient'}
        className={`rounded-xl py-2.5 text-xs font-bold transition ${registerRole === 'patient' ? 'bg-white text-navy-900 shadow-xs' : 'text-text-muted hover:text-navy-800'}`}>
        Pasien / Umum
      </button>
      <button type="button" onClick={() => onSelect('doctor')} aria-pressed={registerRole === 'doctor'}
        className={`rounded-xl py-2.5 text-xs font-bold transition ${registerRole === 'doctor' ? 'bg-navy-900 text-white shadow-xs' : 'text-text-muted hover:text-navy-800'}`}>
        Dokter / Tenaga Medis
      </button>
    </div>
  );
}

export function LoginGoogleButton({ isLoading, onClick }: { isLoading: boolean; onClick: () => void }) {
  const disabled = isLoading || !GOOGLE_SIGNIN_ENABLED;
  return (
    <div className="space-y-3">
    {GOOGLE_SIGNIN_ENABLED ? null : <GoogleDemoNotice />}
    <button type="button" disabled={disabled} onClick={onClick}
      className="w-full py-3.5 px-4 rounded-2xl bg-white hover:bg-slate-50 active:scale-[0.98] border border-slate-200 text-navy-800 font-bold text-sm shadow-xs transition-all duration-300 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed">
      <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24">
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
      </svg>
      <span>Masuk dengan Google</span>
    </button>
    </div>
  );
}

export function LoginAlertsArea({ notice, error }: { notice: string | null; error: string | null }) {
  return (
    <>
      {notice ? (
        <div className="p-3.5 rounded-xl bg-sky-50 border border-sky-200 text-xs text-sky-900 leading-relaxed font-medium">{notice}</div>
      ) : null}
      {error ? (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-xs text-rose-800 leading-relaxed font-semibold flex items-start gap-2">
          <span className="shrink-0 font-bold">⚠️</span>
          <span>{error}</span>
        </div>
      ) : null}
    </>
  );
}

interface LoginEmailFormProps {
  mode: LoginMode;
  email: string; onEmailChange: (v: string) => void;
  password: string; onPasswordChange: (v: string) => void;
  showPassword: boolean; onTogglePassword: () => void;
  isLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export function LoginEmailForm({ mode, email, onEmailChange, password, onPasswordChange, showPassword, onTogglePassword, isLoading, onSubmit }: LoginEmailFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <div className="space-y-1.5 text-left">
        <label htmlFor="email-input" className="block text-xs font-bold text-navy-800 uppercase tracking-wide">Alamat Email</label>
        <input id="email-input" type="email" required autoComplete="email" value={email} disabled={isLoading}
          onChange={(e) => onEmailChange(e.target.value)} placeholder="nama@email.com"
          className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all disabled:opacity-50" />
      </div>
      <div className="space-y-1.5 text-left">
        <div className="flex items-center justify-between">
          <label htmlFor="password-input" className="block text-xs font-bold text-navy-800 uppercase tracking-wide">Kata Sandi</label>
          {mode === 'login' ? (
            <Link href="/lupa-sandi" className="text-xs font-semibold text-sky-600 hover:text-sky-800 hover:underline">Lupa kata sandi?</Link>
          ) : null}
        </div>
        <div className="relative">
          <input id="password-input" type={showPassword ? 'text' : 'password'} required
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            value={password} disabled={isLoading} onChange={(e) => onPasswordChange(e.target.value)}
            placeholder={mode === 'login' ? 'Kata sandi Anda' : `Minimal ${PASSWORD_MIN_LENGTH} karakter`}
            className="w-full px-4 py-3 rounded-xl bg-white/80 border border-slate-300 text-sm text-text-main placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-transparent transition-all disabled:opacity-50 pr-12" />
          <button type="button" aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            onClick={onTogglePassword}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-navy-800 p-1 text-xs font-bold cursor-pointer">
            {showPassword ? 'Tutup' : 'Lihat'}
          </button>
        </div>
      </div>
      <button type="submit" disabled={isLoading}
        className="w-full py-3.5 px-4 rounded-2xl bg-navy-800 hover:bg-navy-900 active:scale-[0.98] text-white font-bold text-sm shadow-[0_12px_28px_rgba(19,73,92,0.13)] transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed mt-2">
        {isLoading ? (
          <><BusySkeleton /><span>Memproses...</span></>
        ) : (
          <span>{mode === 'login' ? 'Masuk ke Akun' : 'Daftar Akun Baru'}</span>
        )}
      </button>
    </form>
  );
}

export function LoginFooter({ mode, initialMode, onSwitchMode }: { mode: LoginMode; initialMode?: LoginMode; onSwitchMode: (m: LoginMode) => void }) {
  return (
    <>
      <div className="pt-2 text-center text-xs text-text-body">
        {mode === 'login' ? (
          <p>
            <Link href="/daftar" onClick={(e) => { if (initialMode) { e.preventDefault(); onSwitchMode('register'); } }}
              className="font-bold text-sky-600 hover:text-sky-800 hover:underline">
              Belum punya akun? Daftar di sini
            </Link>
          </p>
        ) : (
          <p>
            <Link href="/masuk" onClick={(e) => { if (initialMode) { e.preventDefault(); onSwitchMode('login'); } }}
              className="font-bold text-sky-600 hover:text-sky-800 hover:underline">
              Sudah punya akun? Masuk di sini
            </Link>
          </p>
        )}
      </div>
      <div className="pt-4 border-t border-slate-200/80 flex flex-col items-center gap-2.5 text-center">
        <Link href="/perkenalan" className="text-xs font-bold text-sky-700 hover:text-sky-900 hover:underline">
          Baru di sini? Kenalan dengan Bino dulu →
        </Link>
        <Link href="/sos" className="inline-flex items-center gap-1.5 text-xs font-extrabold text-rose-600 hover:text-rose-700 hover:underline">
          <UiGlyph name="emergency" size={16} />
          <span>Darurat Medis? Panggil 119</span>
        </Link>
      </div>
    </>
  );
}

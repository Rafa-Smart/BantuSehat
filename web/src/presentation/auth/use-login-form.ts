'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  PASSWORD_LOGIN_MIN_LENGTH,
  PASSWORD_LOGIN_TOO_SHORT_MESSAGE,
  PASSWORD_MIN_LENGTH,
  PASSWORD_TOO_SHORT_MESSAGE,
} from '@/domain/entities/password-policy';
import { buildGoogleOAuthUrl, signInWithEmail, signUpWithEmail } from '@/composition/account';
import { PatientConsentRepositoryImpl } from '@/composition/consent';
import {
  communityRequest,
  writeCachedMemberRole,
  type CommunityMember,
} from '@/composition/community';
import { clearDoctorIntent, writeDoctorIntent } from '@/composition/doctor-intent';
import { getMedicalProfile } from '@/composition/profile';
import { useCooldownGuard } from '@/presentation/security/use-cooldown-guard';
import { resolveLoginLandingPath, resolveLoginRedirect } from '@/domain/community/doctor-intent';

export type LoginMode = 'login' | 'register';
export type LoginRole = 'patient' | 'doctor';

interface UseLoginFormProps {
  initialMode?: LoginMode;
  initialRole?: LoginRole;
  initialNotice?: string;
  initialError?: string;
  redirectTo?: string;
  onSuccess?: () => void;
}

export function useLoginForm({
  initialMode = 'login',
  initialRole = 'patient',
  initialNotice,
  initialError,
  redirectTo = '/app',
  onSuccess,
}: UseLoginFormProps) {
  const router = useRouter();
  const cooldown = useCooldownGuard('auth');
  const [mode, setMode] = useState<LoginMode>(initialMode);
  const [registerRole, setRegisterRole] = useState<LoginRole>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('peran') !== 'dokter') return;
    const frame = window.requestAnimationFrame(() => setRegisterRole('doctor'));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  // Peran server belum diketahui sebelum masuk (Google/pendaftaran), jadi pilihan pengguna menentukan tujuan.
  const chosenRedirect = resolveLoginRedirect(redirectTo, registerRole);
  const rememberChosenRole = () => (registerRole === 'doctor' ? writeDoctorIntent() : clearDoctorIntent());

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleGoogleLogin = () => {
    if (typeof window !== 'undefined') {
      rememberChosenRole();
      window.location.href = buildGoogleOAuthUrl(chosenRedirect);
    }
  };

  const navigate = (path: string) => {
    if (typeof window !== 'undefined') window.location.assign(path);
    else router.push(path);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    if (!cooldown.guard()) return;
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) { setError('Masukkan alamat email yang valid.'); return; }
    // Masuk memakai batas longgar agar akun lama tidak terkunci; daftar wajib sesuai kebijakan sandi.
    const minLength = mode === 'login' ? PASSWORD_LOGIN_MIN_LENGTH : PASSWORD_MIN_LENGTH;
    if (password.length < minLength) {
      setError(mode === 'login' ? PASSWORD_LOGIN_TOO_SHORT_MESSAGE : PASSWORD_TOO_SHORT_MESSAGE);
      return;
    }
    setIsLoading(true); setError(null); setNotice(null);
    try {
      if (mode === 'login') {
        await signInWithEmail(trimmedEmail, password);
        cooldown.reset();
        rememberChosenRole();
        if (onSuccess) { onSuccess(); return; }
        let targetPath = redirectTo;
        let isPatientLanding = true;
        if (redirectTo === '/app') {
          try {
            const member = await communityRequest<CommunityMember>('/me');
            writeCachedMemberRole(member.role);
            targetPath = resolveLoginLandingPath(member.role, registerRole === 'doctor');
            isPatientLanding = targetPath === '/app';
          } catch { targetPath = '/app'; }
        }
        // Portal dokter/admin tidak memakai persetujuan privasi dan wizard profil medis pasien.
        if (!isPatientLanding) { navigate(targetPath); return; }
        try {
          const status = await new PatientConsentRepositoryImpl().getStatus();
          if (status.accepted) {
            try {
              const profile = await getMedicalProfile();
              navigate(profile.needs_onboarding
                ? `/onboarding/profile?redirect=${encodeURIComponent(targetPath)}`
                : targetPath);
            } catch {
              // The shell performs the same check before showing patient content.
              navigate(targetPath);
            }
            return;
          }
        } catch { /* fallback to consent */ }
        navigate(`/consent?redirect=${encodeURIComponent(targetPath)}`);
      } else {
        const result = await signUpWithEmail(trimmedEmail, password);
        if (result.signedIn) {
          rememberChosenRole();
          if (onSuccess) { onSuccess(); }
          else if (registerRole === 'doctor') navigate(chosenRedirect);
          else navigate(`/consent?redirect=${encodeURIComponent(chosenRedirect)}`);
        } else {
          setNotice(
            registerRole === 'doctor'
              ? 'Pendaftaran akun dokter berhasil. Konfirmasi email Anda lalu masuk untuk melengkapi verifikasi STR/SIP di Dashboard Dokter.'
              : result.message || 'Pendaftaran berhasil diproses. Instruksi konfirmasi telah dikirim ke email Anda. Silakan periksa kotak masuk atau spam.',
          );
          setMode('login');
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat memproses permintaan.');
    } finally { setIsLoading(false); }
  };

  return {
    mode, setMode, registerRole, setRegisterRole,
    email, setEmail, password, setPassword,
    showPassword, setShowPassword,
    isLoading, error, setError, notice,
    handleSubmit, handleGoogleLogin,
    chosenRedirect, cooldown,
  };
}

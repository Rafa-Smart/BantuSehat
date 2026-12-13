'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { buildGoogleOAuthUrl, signInWithEmail, signUpWithEmail } from '@/composition/account';
import { PatientConsentRepositoryImpl } from '@/composition/consent';
import {
  communityRequest,
  resolveRoleLandingPath,
  writeCachedMemberRole,
  type CommunityMember,
} from '@/composition/community';

export type LoginMode = 'login' | 'register';
export type LoginRole = 'patient' | 'doctor';

interface UseLoginFormProps {
  initialMode?: LoginMode;
  initialRole?: LoginRole;
  initialNotice?: string;
  redirectTo?: string;
  onSuccess?: () => void;
}

export function useLoginForm({
  initialMode = 'login',
  initialRole = 'patient',
  initialNotice,
  redirectTo = '/app',
  onSuccess,
}: UseLoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>(initialMode);
  const [registerRole, setRegisterRole] = useState<LoginRole>(initialRole);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(initialNotice ?? null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('peran') !== 'dokter') return;
    const frame = window.requestAnimationFrame(() => setRegisterRole('doctor'));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const effectiveRegisterRedirect =
    redirectTo === '/app' && registerRole === 'doctor' ? '/app/dokter?onboarding=1' : redirectTo;

  const isValidEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleGoogleLogin = () => {
    if (typeof window !== 'undefined') {
      window.location.href = buildGoogleOAuthUrl(
        mode === 'register' ? effectiveRegisterRedirect : redirectTo,
      );
    }
  };

  const navigate = (path: string) => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    if (typeof window !== 'undefined') window.location.assign(path);
    else router.push(path);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    const trimmedEmail = email.trim();
    if (!isValidEmail(trimmedEmail)) { setError('Masukkan alamat email yang valid.'); return; }
    if (password.length < 6) { setError('Kata sandi harus minimal 6 karakter.'); return; }
    setIsLoading(true); setError(null); setNotice(null);
    try {
      if (mode === 'login') {
        await signInWithEmail(trimmedEmail, password);
        if (onSuccess) { onSuccess(); return; }
        let targetPath = redirectTo;
        if (redirectTo === '/app') {
          try {
            const member = await communityRequest<CommunityMember>('/me');
            writeCachedMemberRole(member.role);
            targetPath = resolveRoleLandingPath(member.role);
          } catch { targetPath = '/app'; }
        }
        try {
          const status = await new PatientConsentRepositoryImpl().getStatus();
          if (status.accepted) { navigate(targetPath); return; }
        } catch { /* fallback to consent */ }
        navigate(`/consent?redirect=${encodeURIComponent(targetPath)}`);
      } else {
        const result = await signUpWithEmail(trimmedEmail, password);
        if (result.signedIn) {
          if (onSuccess) { onSuccess(); }
          else navigate(`/consent?redirect=${encodeURIComponent(effectiveRegisterRedirect)}`);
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
    effectiveRegisterRedirect,
  };
}

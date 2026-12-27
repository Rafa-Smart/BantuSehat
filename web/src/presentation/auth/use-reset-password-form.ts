'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { completePasswordReset, verifyRecoveryToken } from '@/composition/password-reset';
import { PASSWORD_MIN_LENGTH, PASSWORD_TOO_SHORT_MESSAGE } from '@/domain/entities/password-policy';

export const INVALID_LINK_MESSAGE = 'Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.';

/**
 * Token pemulihan dibaca dari query string (?token_hash=...&type=recovery), bukan dari tautan
 * Supabase langsung: pemindai keamanan email (mis. Gmail) memuat setiap tautan di email secara
 * otomatis, yang akan menghabiskan token sekali-pakai sebelum pengguna sungguhan sempat klik.
 * Dengan pola ini, tautan di email hanya membuka halaman kita; token baru benar-benar ditukar
 * saat pengguna sendiri menekan tombol "Lanjutkan".
 */
function readRecoveryTokenHash(): string {
  const params = new URLSearchParams(window.location.search);
  const hash = params.get('type') === 'recovery' ? params.get('token_hash') ?? '' : '';
  if (window.location.search) window.history.replaceState(null, '', window.location.pathname);
  return hash;
}

export function useResetPasswordForm(onSuccess?: () => void) {
  const [tokenHash, setTokenHash] = useState('');
  const [checkedUrl, setCheckedUrl] = useState(false);
  const [accessToken, setAccessToken] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const didReadUrl = useRef(false);
  useEffect(() => {
    // Baca token_hash lalu bersihkan dari URL (readRecoveryTokenHash mengubah window.location):
    // StrictMode menjalankan efek mount dua kali di dev, dan run kedua akan membaca URL yang sudah
    // dibersihkan oleh run pertama, menimpa tokenHash dengan string kosong tanpa guard ini.
    if (didReadUrl.current) return;
    didReadUrl.current = true;
    setTokenHash(readRecoveryTokenHash());
    setCheckedUrl(true);
  }, []);

  const handleContinue = async () => {
    if (isVerifying || !tokenHash) return;
    setIsVerifying(true);
    setError(null);
    try {
      setAccessToken(await verifyRecoveryToken(tokenHash));
    } catch (err) {
      setError(err instanceof Error ? err.message : INVALID_LINK_MESSAGE);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    if (!accessToken) { setError(INVALID_LINK_MESSAGE); return; }
    if (newPassword.length < PASSWORD_MIN_LENGTH) { setError(PASSWORD_TOO_SHORT_MESSAGE); return; }
    if (newPassword !== confirmPassword) { setError('Konfirmasi kata sandi tidak cocok.'); return; }
    setIsLoading(true);
    setError(null);
    setNotice(null);
    try {
      await completePasswordReset(accessToken, newPassword);
      setNotice('Kata sandi berhasil diperbarui. Silakan masuk kembali dengan kata sandi baru Anda.');
      if (onSuccess) onSuccess();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui kata sandi. Coba minta tautan pemulihan baru.');
    } finally {
      setIsLoading(false);
    }
  };

  return {
    tokenHash, checkedUrl, accessToken, isVerifying,
    newPassword, setNewPassword, confirmPassword, setConfirmPassword,
    showPassword, setShowPassword, isLoading, error, setError, notice,
    handleContinue, handleSubmit,
  };
}

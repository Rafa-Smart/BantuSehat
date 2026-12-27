// @vitest-environment happy-dom
// Alur atur ulang sandi harus menukar token_hash lewat klik pengguna (POST), bukan otomatis saat
// halaman dimuat: tautan di email hanya membuka halaman ini, supaya pemindai keamanan email yang
// memuat tautan secara otomatis (GET) tidak ikut menghabiskan token sekali-pakai.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const verifyRecoveryToken = vi.fn();
const completePasswordReset = vi.fn();
vi.mock('@/composition/password-reset', () => ({
  verifyRecoveryToken: (...args: unknown[]) => verifyRecoveryToken(...args),
  completePasswordReset: (...args: unknown[]) => completePasswordReset(...args),
}));

import { ResetPasswordForm } from '@/presentation/auth/reset-password-form';

function setUrl(search: string) {
  window.history.pushState({}, '', `/atur-ulang-sandi${search}`);
}

describe('ResetPasswordForm: pertukaran token_hash via klik pengguna', () => {
  beforeEach(() => {
    verifyRecoveryToken.mockReset();
    completePasswordReset.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
    setUrl('');
  });

  it('tanpa token_hash di URL: tampil error, tidak ada tombol lanjutkan atau form sandi', async () => {
    setUrl('');
    render(<ResetPasswordForm />);
    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain('Tautan pemulihan tidak valid atau sudah kedaluwarsa');
    expect(screen.queryByRole('button', { name: /lanjutkan/i })).toBeNull();
    expect(screen.queryByLabelText('Kata Sandi Baru')).toBeNull();
    expect(verifyRecoveryToken).not.toHaveBeenCalled();
  });

  it('dengan token_hash: tombol lanjutkan tampil, token belum ditukar sebelum diklik', async () => {
    setUrl('?token_hash=abc123&type=recovery');
    render(<ResetPasswordForm />);
    await act(async () => {});

    expect(screen.getByRole('button', { name: /lanjutkan atur ulang sandi/i })).toBeTruthy();
    expect(verifyRecoveryToken).not.toHaveBeenCalled();
    expect(screen.queryByLabelText('Kata Sandi Baru')).toBeNull();
  });

  it('klik lanjutkan menukar token lalu menampilkan form sandi; submit memanggil completePasswordReset', async () => {
    verifyRecoveryToken.mockResolvedValue('session-access-token');
    setUrl('?token_hash=abc123&type=recovery');
    render(<ResetPasswordForm />);
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: /lanjutkan atur ulang sandi/i }));
    await act(async () => {});

    expect(verifyRecoveryToken).toHaveBeenCalledWith('abc123');
    const newPasswordInput = screen.getByPlaceholderText('Minimal 10 karakter');
    const confirmInput = screen.getByPlaceholderText('Ketik ulang kata sandi baru');
    fireEvent.change(newPasswordInput, { target: { value: 'sandiBaru123' } });
    fireEvent.change(confirmInput, { target: { value: 'sandiBaru123' } });
    fireEvent.click(screen.getByRole('button', { name: /simpan kata sandi baru/i }));
    await act(async () => {});

    expect(completePasswordReset).toHaveBeenCalledWith('session-access-token', 'sandiBaru123');
  });

  it('token_hash kedaluwarsa/dipakai pemindai email: klik lanjutkan menampilkan error, form sandi tidak muncul', async () => {
    verifyRecoveryToken.mockRejectedValue(new Error('Tautan pemulihan tidak valid atau sudah kedaluwarsa. Minta tautan baru.'));
    setUrl('?token_hash=sudah-dipakai&type=recovery');
    render(<ResetPasswordForm />);
    await act(async () => {});

    fireEvent.click(screen.getByRole('button', { name: /lanjutkan atur ulang sandi/i }));
    await act(async () => {});

    expect(screen.getByRole('alert').textContent).toContain('Tautan pemulihan tidak valid atau sudah kedaluwarsa');
    expect(screen.queryByLabelText('Kata Sandi Baru')).toBeNull();
  });
});

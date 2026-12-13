'use client';

import { useState } from 'react';
import { deletePatientAccount, loadPatientDataCopy } from '@/composition/settings';
import type { StoredAccountSession } from '@/domain/entities/multi-account';

interface PatientDataRightsInput {
  activeAccount: StoredAccountSession | null | undefined;
  onDeleteAccount?: () => Promise<void> | void;
}

/** Hak data pasien: unduh salinan rekam medis dan hapus akun permanen (keduanya berbagi `deleteError`). */
export function usePatientDataRights({ activeAccount, onDeleteAccount }: PatientDataRightsInput) {
  const [downloadSuccess, setDownloadSuccess] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const handleDownloadCopy = async () => {
    try {
      const { chat, screening } = await loadPatientDataCopy();
      const payload = {
        exported_at: new Date().toISOString(),
        patient: activeAccount
          ? {
              user_id: activeAccount.userId,
              email: activeAccount.email,
              display_name: activeAccount.displayName,
            }
          : null,
        chat_history: chat,
        screening_history: screening,
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `healty-rekam-medis-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
      setDownloadSuccess(true);
      setTimeout(() => setDownloadSuccess(false), 3000);
    } catch {
      setDeleteError('Salinan rekam medis belum dapat dibuat. Periksa koneksi lalu coba lagi.');
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteConfirmText.trim() !== 'HAPUS AKUN') return;
    setDeleteError(null);
    setDeletingAccount(true);
    try {
      await deletePatientAccount();
      await onDeleteAccount?.();
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Penghapusan akun belum berhasil.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const openDeleteConfirm = () => setShowDeleteConfirm(true);

  const cancelDeleteConfirm = () => {
    setShowDeleteConfirm(false);
    setDeleteConfirmText('');
    setDeleteError(null);
  };

  return {
    downloadSuccess,
    showDeleteConfirm,
    deleteConfirmText,
    setDeleteConfirmText,
    deletingAccount,
    deleteError,
    handleDownloadCopy,
    handleDeleteAccount,
    openDeleteConfirm,
    cancelDeleteConfirm,
  };
}

export type PatientDataRights = ReturnType<typeof usePatientDataRights>;

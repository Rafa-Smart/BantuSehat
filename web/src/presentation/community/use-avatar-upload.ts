'use client';

import { useState } from 'react';
import { uploadAvatar } from '@/composition/community';

/** Unggah foto profil sendiri; `onUploaded` menerima URL baru untuk disimpan di state layar pemanggil. */
export function useAvatarUpload(onUploaded: (avatarUrl: string) => void) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  async function handleFile(file: File) {
    setUploading(true);
    setError('');
    try {
      const { avatar_url } = await uploadAvatar(file);
      onUploaded(avatar_url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Foto profil gagal diunggah.');
    } finally {
      setUploading(false);
    }
  }

  return { uploading, error, handleFile };
}

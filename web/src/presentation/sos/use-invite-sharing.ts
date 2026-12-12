'use client';

import { useState } from 'react';

export function useInviteSharing(setError: (message: string | null) => void) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyInvite = async (key: string, link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopiedId(key);
      setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2500);
    } catch {
      setError('Gagal menyalin tautan undangan.');
    }
  };

  const handleShareInvite = async (contactName: string, link: string) => {
    const text = `Halo ${contactName}, klik tautan ini lalu tekan Start di Telegram agar saya bisa mengirim sinyal darurat SOS ke Anda via BantuSehat:\n${link}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: 'Undangan Kontak Darurat BantuSehat', text, url: link });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    await handleCopyInvite(contactName, link);
  };

  return { copiedId, handleCopyInvite, handleShareInvite };
}

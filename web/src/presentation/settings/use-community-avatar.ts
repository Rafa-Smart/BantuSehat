'use client';

import { useEffect, useState } from 'react';
import { communityRequest, type CommunityMember } from '@/composition/community';

/** Foto profil komunitas untuk akun aktif; dipakai juga di Pengaturan agar satu foto untuk satu akun. */
export function useCommunityAvatar(userId: string | undefined): string | null {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const request = userId
      ? communityRequest<CommunityMember>('/me').then((member) => member.avatar_url ?? null).catch(() => null)
      : Promise.resolve(null);
    request.then((url) => {
      if (!cancelled) setAvatarUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return avatarUrl;
}

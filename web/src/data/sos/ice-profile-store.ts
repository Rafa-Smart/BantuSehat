import {
  DEFAULT_ICE_PROFILE,
  type EmergencyIceProfile,
} from '@/domain/entities/emergency-ice';

export const LOCAL_STORAGE_ICE_KEY = 'healty_ice_profile';

export function iceProfileStorageKey(userId?: string | null): string {
  return `${LOCAL_STORAGE_ICE_KEY}:${userId?.trim() || 'guest'}`;
}

export function readIceProfile(userId?: string | null): EmergencyIceProfile {
  if (typeof globalThis === 'undefined' || !('localStorage' in globalThis)) {
    return DEFAULT_ICE_PROFILE;
  }
  try {
    const key = iceProfileStorageKey(userId);
    const saved = globalThis.localStorage.getItem(key);
    if (!saved) return DEFAULT_ICE_PROFILE;
    const parsed = JSON.parse(saved) as Partial<EmergencyIceProfile>;
    return { ...DEFAULT_ICE_PROFILE, ...parsed };
  } catch {
    return DEFAULT_ICE_PROFILE;
  }
}

export function saveIceProfile(profile: EmergencyIceProfile, userId?: string | null): EmergencyIceProfile {
  const updated: EmergencyIceProfile = {
    ...profile,
    updatedAtIso: new Date().toISOString(),
  };
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis) {
      globalThis.localStorage.setItem(iceProfileStorageKey(userId), JSON.stringify(updated));
    }
  } catch {
    // Tetap kembalikan profil terbaru ke UI walau penyimpanan dibatasi.
  }
  return updated;
}
